// POST /api/pay/check {order} → asks areeba/Cybersource directly (Transaction Search) whether this order was paid.
// Safety net for a payment that went through at the bank but whose result never reached /api/pay/confirm
// (phone locked, network dropped, page closed right after the OTP). Only a successful, signed-API transaction that
// carries THIS order's reference, the exact amount in USD, and isn't already used by another order marks it paid.
// Staff (Authorization: Bearer …) may add {peek:true} to see what areeba holds for an order without changing anything.
import { configured, cybsFetch, sbGetOrder, sbPatchOrder, svcHeaders, json } from '../../_lib/cybs.js';
import { releaseOrder } from '../../_lib/release.js';
import { staffFrom } from '../../_lib/staffauth.js';
import { orderEmail, sendMail } from '../../_lib/mail.js';
import { pushStaff } from '../../_lib/push.js';

export const onRequestOptions = () => new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' } });

const appOk = (apps, names) => (apps || []).some(a => names.includes(a.name) && (String(a.rCode) === '1' || /SOK/i.test(a.rFlag || '')));

export async function onRequestPost({ request, env }) {
  if (!configured(env) || !env.SUPABASE_SERVICE_KEY) return json({ error: 'Online payment is not enabled yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const id = String(b.order || '').trim(); if (!/^[A-Z0-9]{4,16}$/.test(id)) return json({ error: 'Bad order id' }, 400);
  const row = await sbGetOrder(env, id); if (!row) return json({ error: 'Order not found' }, 404);
  const d = row.data || {};
  const staff = b.peek || b.force ? await staffFrom(env, request) : null;
  const peek = !!(b.peek && staff);
  if (d.paid && !peek) return json({ ok: true, paid: true, already: true });
  if (!peek) {
    if (d.pay !== 'card' && row.type !== 'intl' && row.type !== 'paylink') return json({ ok: false, paid: false, reason: 'not a card order' });
    // Gentle rate limit: one areeba lookup per order every 20 s (staff are not limited).
    const last = (d.payment && d.payment.checkedAt) || 0; if (!staff && Date.now() - last < 20000) return json({ ok: false, paid: false, wait: true });
  }
  const r = await cybsFetch(env, 'POST', '/tss/v2/searches', { save: false, name: 'order ' + id, timezone: 'UTC', query: `clientReferenceInformation.code:${id}`, offset: 0, limit: 20, sort: 'submitTimeUtc:desc' });
  if (!r.ok) return json({ ok: false, paid: false, error: `areeba search ${r.status}`, detail: peek ? r.text.slice(0, 400) : undefined }, 502);
  const list = ((r.json && r.json._embedded && r.json._embedded.transactionSummaries) || []).filter(t => (t.clientReferenceInformation || {}).code === id);
  const view = list.map(t => { const a = (t.orderInformation || {}).amountDetails || {}; return { id: t.id, at: t.submitTimeUtc, amount: +a.totalAmount || 0, currency: a.currency, auth: appOk(t.applicationInformation && t.applicationInformation.applications, ['ics_auth']), capture: appOk(t.applicationInformation && t.applicationInformation.applications, ['ics_bill']), apps: ((t.applicationInformation || {}).applications || []).map(x => `${x.name}:${x.rCode}${x.rFlag ? '/' + x.rFlag : ''}`).join(' ') }; });
  if (peek) return json({ ok: true, paid: !!d.paid, payRef: d.payRef, transactions: view });
  const hit = view.find(t => t.auth && t.capture && (!t.currency || t.currency === 'USD') && Math.abs(t.amount - +row.total) < 0.01);
  const stamp = { ...(d.payment || {}), checkedAt: Date.now(), found: view.length };
  if (!hit) { await sbPatchOrder(env, id, { data: { ...d, payment: stamp } }); return json({ ok: false, paid: false, found: view.length }); }
  const used = await fetch(`${env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'}/rest/v1/orders?select=id&id=neq.${encodeURIComponent(id)}&data->>payRef=eq.${encodeURIComponent(hit.id)}`, { headers: svcHeaders(env) }).then(x => x.ok ? x.json() : []).catch(() => []);
  if (used.length) return json({ ok: false, paid: false, reason: 'transaction belongs to another order' }, 409);
  const fresh = await sbGetOrder(env, id); if (fresh && (fresh.data || {}).paid) return json({ ok: true, paid: true, already: true });
  const nd = { ...d, paid: true, payRef: hit.id, paidAt: Date.now(), payment: { ...stamp, status: 'CAPTURED', transactionId: hit.id, amount: hit.amount, currency: hit.currency || 'USD', reconciled: true, checks: { amountOk: true, refOk: true, curOk: true, dupOk: true } } };
  await sbPatchOrder(env, id, { data: nd });
  if (row.status === 'awaiting_payment') { await releaseOrder(env, id); return json({ ok: true, paid: true, id: hit.id, reconciled: true }); }
  try { await Promise.all([sendMail(env, { kind: 'shop', ...orderEmail({ ...nd, id }, 'paid') }), pushStaff(env, { title: `💳 Paid · ${id}`, body: `$${(+nd.total || 0).toFixed(2)} received online (confirmed with areeba)`, tag: 'paid-' + id }, null, nd.type === 'intl' ? 'intl' : 'lb')]); } catch (e) {}
  return json({ ok: true, paid: true, id: hit.id, reconciled: true });
}
