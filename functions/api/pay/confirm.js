// POST /api/pay/confirm {order, jwt} — verifies the Unified Checkout result JWT (signature, order, amount) and marks the order paid.
import { configured, verifyResultJwt, sbGetOrder, sbPatchOrder, json } from '../../_lib/cybs.js';
import { orderEmail, sendMail } from '../../_lib/mail.js';
import { pushStaff } from '../../_lib/push.js';

export async function onRequestPost({ request, env }) {
  if (!configured(env) || !env.SUPABASE_SERVICE_KEY) return json({ error: 'Online payment is not enabled yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const id = String(b.order || '').trim(); if (!/^[A-Z0-9]{4,16}$/.test(id)) return json({ error: 'Bad order id' }, 400);
  const row = await sbGetOrder(env, id); if (!row) return json({ error: 'Order not found' }, 404);
  const d = row.data || {}; if (d.paid) return json({ ok: true, already: true });
  let res; try { res = await verifyResultJwt(env, b.jwt); } catch (e) { return json({ ok: false, error: 'verify: ' + e.message }, 400); }
  const det = res.details || {}; const amt = det.orderInformation && det.orderInformation.amountDetails || {}; const proc = det.processorInformation || {};
  const status = String(res.status || res.outcome || '').toUpperCase();
  const ok = /AUTHORIZED|CAPTURED|SETTLED|PENDING_CAPTURE/.test(status) && !/DECLINED|FAILED|CANCEL/.test(status);
  const paidAmt = +(amt.authorizedAmount || amt.totalAmount || 0);
  const ref = det.clientReferenceInformation && det.clientReferenceInformation.code;
  const amountOk = Math.abs(paidAmt - +row.total) < 0.01; const refOk = !ref || ref === id; const curOk = !amt.currency || amt.currency === 'USD';
  const good = ok && amountOk && refOk && curOk;
  const pay = { status, outcome: res.outcome, transactionId: res.id, approvalCode: proc.approvalCode, rrn: proc.retrievalReferenceNumber, responseCode: proc.responseCode, amount: paidAmt, currency: amt.currency, card: det.paymentInformation && det.paymentInformation.card ? { type: det.paymentInformation.card.type, last4: det.paymentInformation.card.suffix } : undefined, at: Date.now(), mismatch: good ? undefined : { ok, amountOk, refOk, curOk } };
  const nd = { ...d, paid: good, payRef: good ? res.id : d.payRef, paidAt: good ? Date.now() : d.paidAt, payment: { ...(d.payment || {}), ...pay, attempts: ((d.payment && d.payment.attempts) || 0) + 1 } };
  await sbPatchOrder(env, id, { data: nd });
  if (good) { try { await Promise.all([sendMail(env, { kind: 'shop', ...orderEmail({ ...nd, id }, 'paid') }), pushStaff(env, { title: `💳 Paid · ${id}`, body: `$${(+nd.total || 0).toFixed(2)} received online`, tag: 'paid-' + id })]); } catch (e) {} }
  return json({ ok: good, status, amount: paidAmt, id: res.id });
}
