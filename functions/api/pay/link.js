// POST /api/pay/link { amount, note, lang } (staff panel, owner/manager) → { ok, id, url }
// A payment link for a custom amount: a WhatsApp/phone order, a deposit, or areeba's test transaction.
// It is stored as an order of type 'paylink' (id P + 7 digits — /api/order only accepts Q/W ids, so customers can't make one),
// is paid on the normal secure page (/api/pay/start) and is marked paid by /api/pay/confirm after the signed result is verified.
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { configured, json } from '../../_lib/cybs.js';
export const onRequestOptions = () => new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' } });
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager'].includes(me.role)) return json({ error: 'Only an owner or manager can create payment links.' }, 403);
  if (!configured(env)) return json({ error: 'Card payments are not connected yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const amount = Math.round(+b.amount * 100) / 100; if (!(amount >= 0.5 && amount <= 5000)) return json({ error: 'Amount must be between $0.50 and $5,000.' }, 400);
  const note = String(b.note || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 120) || 'Payment';
  const lang = b.lang === 'ar' ? 'ar' : 'en';
  const c = sbCfg(env); const ts = Date.now();
  for (let tries = 0; tries < 4; tries++) {
    const id = 'P' + String(Math.floor(1e6 + Math.random() * 9e6));
    const data = { id, type: 'paylink', branch: 'malla', status: 'received', ts, total: amount, pay: 'card', paid: false, lines: [], customer: { name: note }, paylink: { note, by: me.email, at: ts, lang } };
    const row = { id, status: 'received', branch: 'malla', type: 'paylink', source: 'staff', customer_name: note, total: amount, ts, data };
    const r = await fetch(`${c.url}/rest/v1/orders`, { method: 'POST', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(row) });
    if (r.ok) return json({ ok: true, id, amount, url: `${new URL(request.url).origin}/api/pay/start?order=${id}&lang=${lang}&back=link` });
    if (r.status !== 409) return json({ error: 'Could not save the link (' + r.status + ')' }, 500);
  }
  return json({ error: 'Please try again.' }, 500);
}
