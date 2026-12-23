// POST /api/pay/confirm {order, jwt} — verifies the Unified Checkout result JWT (signature, order, amount) and marks the order paid.
import { configured, verifyResultJwt, sbGetOrder, sbPatchOrder, svcHeaders, json } from '../../_lib/cybs.js';
import { orderEmail, sendMail } from '../../_lib/mail.js';
import { pushStaff } from '../../_lib/push.js';
import { releaseOrder } from '../../_lib/release.js';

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
  const amountOk = Math.abs(paidAmt - +row.total) < 0.01; const refOk = ref === id; const curOk = !amt.currency || amt.currency === 'USD';
  // refOk: the payment must carry THIS order's reference (set in the session) — never accept an unlabelled one.
  // A transaction can pay for one order only (blocks re-using a valid result on another order of the same amount)
  let dupOk = true; if (res.id) { const r = await fetch(`${env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'}/rest/v1/orders?select=id&id=neq.${encodeURIComponent(id)}&data->>payRef=eq.${encodeURIComponent(res.id)}`, { headers: svcHeaders(env) }).then(x => x.ok ? x.json() : []).catch(() => []); dupOk = !r.length; }
  const good = ok && amountOk && refOk && curOk && dupOk;
  const pay = { checks: { amountOk, refOk, curOk, dupOk }, status, outcome: res.outcome, transactionId: res.id, approvalCode: proc.approvalCode, rrn: proc.retrievalReferenceNumber, responseCode: proc.responseCode, amount: paidAmt, currency: amt.currency, card: det.paymentInformation && det.paymentInformation.card ? { type: det.paymentInformation.card.type, last4: det.paymentInformation.card.suffix } : undefined, error: good ? undefined : reasonOf(res), at: Date.now(), mismatch: good ? undefined : { ok, amountOk, refOk, curOk } };
  const nd = { ...d, paid: good, payRef: good ? res.id : d.payRef, paidAt: good ? Date.now() : d.paidAt, payment: { ...(d.payment || {}), ...pay, attempts: ((d.payment && d.payment.attempts) || 0) + 1 } };
  await sbPatchOrder(env, id, { data: nd });
  if (good && row.status === 'awaiting_payment') { await releaseOrder(env, id); return json({ ok: true, status, amount: paidAmt, id: res.id }); }   // the new-order alert says it's paid
  if (good) { try { await Promise.all([sendMail(env, { kind: 'shop', ...orderEmail({ ...nd, id }, 'paid') }), pushStaff(env, { title: `💳 Paid · ${id}`, body: `$${(+nd.total || 0).toFixed(2)} received online`, tag: 'paid-' + id }, null, nd.type === 'intl' ? 'intl' : 'lb')]); } catch (e) {} }
  return json({ ok: good, status, amount: paidAmt, id: res.id, reason: good ? undefined : reasonOf(res) });
}

// Short, card-free description of why the bank/processor refused (reason code + missing/invalid fields).
function reasonOf(res) {
  const d = res.details || {}; const e = d.errorInformation || res.errorInformation || {};
  const parts = [e.reason || d.reason || res.reason, e.message || d.message || res.message].filter(Boolean);
  const f = (e.details || d.details || []).map(x => (x.field || '') + (x.reason ? ':' + x.reason : '')).filter(Boolean);
  if (f.length) parts.push(f.join(', '));
  const pi = d.processorInformation || {}; if (pi.responseCode) parts.push('resp ' + pi.responseCode);
  return parts.join(' · ').slice(0, 300) || undefined;
}
