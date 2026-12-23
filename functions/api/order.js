// POST /api/order { order, ts } — the ONLY way customers (app + website) place orders.
// 1) Cloudflare Turnstile check (bot protection; on when TURNSTILE_SECRET is set)  2) shape checks + per-phone rate limit
// 3) insert with the service key (anonymous inserts are closed in the database)  4) alert the shop (push + e-mail).
import { onRequestPost as notify } from './notify.js';
import { liveCatalog, rewardsUsed, priceCheck } from '../_lib/pricing.js';
import { AWAIT } from '../_lib/release.js';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors } });
export const onRequestOptions = () => new Response(null, { headers: cors });

async function turnstileOk(env, token, ip) {
  const secret = String(env.TURNSTILE_SECRET || '').trim();
  if (!secret) return { ok: true, off: true };                       // not configured yet → don't block real customers
  if (!token) return { ok: false };
  const body = new FormData(); body.append('secret', secret); body.append('response', String(token)); if (ip) body.append('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body }).then(x => x.json()).catch(() => ({ success: false }));
  return { ok: !!r.success, codes: r['error-codes'] };
}

export async function onRequestPost(ctx) {
  const { request, env } = ctx;
  let b; try { b = await request.json(); } catch { return J({ error: 'bad json' }, 400); }
  const o = b && b.order; if (!o || typeof o !== 'object') return J({ error: 'order?' }, 400);
  if (JSON.stringify(o).length > 30000) return J({ error: 'order too large' }, 413);
  const id = String(o.id || '');
  if (!/^(Q\d{8}|W\d{6})$/.test(id)) return J({ error: 'bad order id' }, 400);
  if (!['delivery', 'pickup', 'intl'].includes(o.type)) return J({ error: 'bad type' }, 400);
  if (!/^[a-z]{2,20}$/.test(String(o.branch || ''))) return J({ error: 'bad branch' }, 400);
  if (!Array.isArray(o.lines) || !o.lines.length || o.lines.length > 60) return J({ error: 'bad items' }, 400);
  const c = o.customer || {}; const digits = String(c.phone || '').replace(/\D/g, '');
  if (digits.length < 7 || !String(c.name || '').trim()) return J({ error: 'name and phone required' }, 400);
  if (!(+o.total >= 0 && +o.total < 100000)) return J({ error: 'bad total' }, 400);

  const ts = await turnstileOk(env, b.ts, request.headers.get('CF-Connecting-IP'));
  if (!ts.ok) return J({ error: 'verify', message: 'Please wait a moment and try again — we could not verify this order.' }, 403);

  const svc = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  if (!svc) return J({ error: 'not configured' }, 503);
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co';
  const H = svc.startsWith('sb_') ? { apikey: svc } : { apikey: svc, Authorization: `Bearer ${svc}` };

  // rate limit: at most 5 orders per phone number in 10 minutes
  const since = Date.now() - 10 * 60 * 1000;
  const recent = await fetch(`${url}/rest/v1/orders?select=id&customer_phone=eq.${encodeURIComponent(String(c.phone).trim())}&ts=gte.${since}`, { headers: H }).then(x => x.ok ? x.json() : []).catch(() => []);
  if (recent.length >= 5) return J({ error: 'rate', message: 'Too many orders in a short time. Please call or WhatsApp the shop.' }, 429);

  // Loyalty rewards: the points are spent here, on the server, before the order is saved.
  let C = null, used = [], cost = 0;
  try { C = await liveCatalog(env); } catch (e) { C = null; }
  if (Array.isArray(o.rewards) && o.rewards.length) {
    if (!C) return J({ error: 'rewards', message: 'Rewards are unavailable right now. Please remove them and try again.' }, 424);
    if (!C.settings.loyaltyOn) return J({ error: 'rewards', message: 'Rewards are switched off at the moment. Please remove them from your cart.' }, 409);
    used = rewardsUsed(o, C); cost = used.reduce((a, r) => a + (+r.points || 0), 0);
    if (used.length !== o.rewards.length) return J({ error: 'rewards', message: 'One of the rewards in your cart no longer exists. Please remove it.' }, 409);
    if (used.some(r => r.type === 'delivery') && o.type !== 'delivery') return J({ error: 'rewards', message: 'Free delivery only applies to delivery orders.' }, 409);
  }
  // server decides these fields — never trust the client for them
  // Customer text can never become HTML anywhere (staff panel, e-mails): swap < > " ` for look-alikes, cap long strings
  const SAFE_CH = { '<': '‹', '>': '›', '"': '”', '`': 'ʼ' };
  const safe = (v, d = 0) => d > 6 ? null : typeof v === 'string' ? v.slice(0, 2000).replace(/[<>"`]/g, ch => SAFE_CH[ch]) : Array.isArray(v) ? v.slice(0, 80).map(x => safe(x, d + 1)) : (v && typeof v === 'object') ? Object.fromEntries(Object.entries(v).slice(0, 80).map(([k, x]) => [String(k).slice(0, 60), safe(x, d + 1)])) : v;
  Object.assign(o, safe(o)); if (Array.isArray(o.lines)) o.lines.forEach(l => { l.qty = Math.max(1, Math.min(200, Math.round(+l.qty) || 1)); l.price = +l.price || 0; });
  const { paid, payRef, paidAt, priceCheck, notifiedAt, history, driverToken, doneAt, dhl, ...clean } = o;
  // Card orders (and every order abroad) wait for the payment: hidden from staff until paid — see _lib/release.js
  const awaitPay = o.pay === 'card' || o.type === 'intl';
  const data = { ...clean, rewards: used.map(r => r.id), pointsSpent: cost || undefined, status: awaitPay ? AWAIT : 'received', ts: Date.now(), turnstile: ts.off ? 'off' : 'ok' };
  const row = { id, status: data.status, branch: o.branch, type: o.type, source: o.source === 'website' ? 'website' : 'app',
    customer_phone: String(o.customer.phone).trim().slice(0, 40), customer_name: String(o.customer.name).trim().slice(0, 120), total: Math.round(+o.total * 100) / 100, ts: data.ts, data };
  // price check for every order — card payments are refused on a mismatch later; cash orders get flagged for staff
  if (C) { try { const pc = await priceCheck(env, { ...row, data }); if (!pc.ok) data.priceCheck = { ...pc, charged: row.total, at: Date.now() }; } catch (e) {} }
  let points = null;
  if (cost > 0) {
    const rr = await fetch(`${url}/rest/v1/rpc/redeem_points`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_phone: row.customer_phone, p_order: id, p_cost: cost }) });
    const rt = await rr.text();
    if (!rr.ok) return J({ error: 'points', message: /not enough points/.test(rt) ? 'Not enough points for the rewards in your cart.' : 'Could not use your points right now. Please try again.' }, 409);
    points = +rt;
  }
  const ins = await fetch(`${url}/rest/v1/orders`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  if (!ins.ok) {
    if (cost > 0) await fetch(`${url}/rest/v1/rpc/order_points_reverse`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_order: id }) }).catch(() => {});
    if (ins.status === 409) return J({ error: 'duplicate order id' }, 409);
    return J({ error: 'could not save order', detail: (await ins.text()).slice(0, 160) }, 424);
  }

  if (awaitPay) return J({ ok: true, id, ts: data.ts, points, awaitingPayment: true });
  const alert = notify({ request: new Request('https://internal/api/notify', { method: 'POST', body: JSON.stringify({ order: id }) }), env }).catch(() => {});
  if (ctx.waitUntil) ctx.waitUntil(alert); else await alert;
  return J({ ok: true, id, ts: data.ts, points });
}
