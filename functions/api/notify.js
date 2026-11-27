// POST /api/notify { order: "Q12345678" } — called by the app/site right after an order is stored. Reads the order back
// from the database (so the e-mail reflects what was really saved) and alerts the shop.
import { orderEmail, sendMail } from '../_lib/mail.js';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
export const onRequestOptions = () => new Response(null, { headers: cors });
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch { return new Response('bad json', { status: 400, headers: cors }); }
  const id = String(b.order || '').replace(/[^A-Z0-9]/g, ''); if (!id) return new Response('order?', { status: 400, headers: cors });
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi';
  const r = await fetch(`${url}/rest/v1/rpc/my_orders`, { method: 'POST', headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [id] }) });
  const rows = r.ok ? await r.json() : []; const row = rows[0]; if (!row) return new Response('not found', { status: 404, headers: cors });
  const o = { ...row.data, status: row.status, id: row.id };
  if (Date.now() - (+o.ts || 0) > 15 * 60 * 1000) return new Response('too old', { status: 409, headers: cors }); // only fresh orders trigger alerts
  const res = await sendMail(env, { kind: 'shop', ...orderEmail(o, 'new') });
  return new Response(JSON.stringify(res), { headers: { 'Content-Type': 'application/json', ...cors } });
}
