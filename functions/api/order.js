// POST /api/order { order, ts } — the ONLY way customers (app + website) place orders.
// 1) Cloudflare Turnstile check (bot protection; on when TURNSTILE_SECRET is set)  2) shape checks + per-phone rate limit
// 3) insert with the service key (anonymous inserts are closed in the database)  4) alert the shop (push + e-mail).
import { onRequestPost as notify } from './notify.js';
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

  // server decides these fields — never trust the client for them
  const { paid, payRef, paidAt, priceCheck, notifiedAt, history, driverToken, doneAt, ...clean } = o;
  const data = { ...clean, status: 'received', ts: Date.now(), turnstile: ts.off ? 'off' : 'ok' };
  const row = { id, status: 'received', branch: o.branch, type: o.type, source: o.source === 'website' ? 'website' : 'app',
    customer_phone: String(c.phone).trim().slice(0, 40), customer_name: String(c.name).trim().slice(0, 120), total: Math.round(+o.total * 100) / 100, ts: data.ts, data };
  const ins = await fetch(`${url}/rest/v1/orders`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) });
  if (ins.status === 409) return J({ error: 'duplicate order id' }, 409);
  if (!ins.ok) return J({ error: 'could not save order', detail: (await ins.text()).slice(0, 160) }, 424);

  const alert = notify({ request: new Request('https://internal/api/notify', { method: 'POST', body: JSON.stringify({ order: id }) }), env }).catch(() => {});
  if (ctx.waitUntil) ctx.waitUntil(alert); else await alert;
  return J({ ok: true, id, ts: data.ts });
}
