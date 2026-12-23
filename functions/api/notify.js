// POST /api/notify { order: "Q12345678" } — called by the app/site right after an order is stored. Reads the order back
// from the database (so the e-mail reflects what was really saved) and alerts the shop.
import { orderEmail, sendMail } from '../_lib/mail.js';
import { pushStaff } from '../_lib/push.js';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
export const onRequestOptions = () => new Response(null, { headers: cors });
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch { return new Response('bad json', { status: 400, headers: cors }); }
  const id = String(b.order || '').replace(/[^A-Z0-9]/g, ''); if (!id) return new Response('order?', { status: 400, headers: cors });
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi';
  const svc0 = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  const r = svc0 ? await fetch(`${url}/rest/v1/orders?id=eq.${encodeURIComponent(id)}&select=*`, { headers: svc0.startsWith('sb_') ? { apikey: svc0 } : { apikey: svc0, Authorization: `Bearer ${svc0}` } })
    : await fetch(`${url}/rest/v1/rpc/my_orders`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [id] }) });
  const rows = r.ok ? await r.json() : []; const row = rows[0]; if (!row) return new Response('not found', { status: 404, headers: cors });
  const o = { ...row.data, status: row.status, id: row.id };
  if (row.status === 'awaiting_payment') return new Response('awaiting payment', { status: 409, headers: cors }); // card orders alert only once paid
  if (Date.now() - (+o.ts || 0) > 15 * 60 * 1000) return new Response('too old', { status: 409, headers: cors }); // only fresh orders trigger alerts
  // once per order: replaying this endpoint must not spam the shop
  const svc = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  if (svc) {
    if (row.data && row.data.notifiedAt) return new Response(JSON.stringify({ ok: true, already: true }), { headers: { 'Content-Type': 'application/json', ...cors } });
    const SH = svc.startsWith('sb_') ? { apikey: svc } : { apikey: svc, Authorization: `Bearer ${svc}` };
    await fetch(`${url}/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { ...SH, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ data: { ...row.data, notifiedAt: Date.now() } }) });
  }
  const where = o.type === 'intl' ? '🌍 International' : (o.type === 'pickup' ? '🏬 Pickup' : '🛵 Delivery') + (o.branch ? ' · ' + o.branch : '');
  const who = (o.customer && (o.customer.name || o.customer.phone)) || '';
  const [res, push] = await Promise.all([
    sendMail(env, { kind: 'shop', ...orderEmail(o, 'new') }),
    pushStaff(env, { title: `New order ${o.id} · $${(+o.total || 0).toFixed(0)}`, body: `${where}${who ? ' · ' + who : ''}`, tag: 'order-' + o.id, url: './admin.html' }, null, o.type === 'intl' ? 'intl' : 'lb'),
  ]);
  return new Response(JSON.stringify({ ...res, push }), { headers: { 'Content-Type': 'application/json', ...cors } });
}
