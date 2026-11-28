// POST /api/pay/notify — Cybersource merchant notification (server-to-server). Verifies the signature and marks the order paid.
import { verify, sbGetOrder, sbPatchOrder, parseForm } from '../../_lib/cybs.js';
import { orderEmail, sendMail } from '../../_lib/mail.js';
import { pushStaff } from '../../_lib/push.js';
export async function onRequestPost({ request, env }) {
  const p = await parseForm(request);
  if (!(await verify(p, env.CYBS_SECRET_KEY))) return new Response('bad signature', { status: 400 });
  await applyResult(env, p);
  return new Response('ok');
}
export async function applyResult(env, p) {
  const id = p.req_reference_number; if (!id) return null;
  const row = await sbGetOrder(env, id); if (!row) return null;
  const d = row.data || {}; const ok = p.decision === 'ACCEPT';
  const pay = { decision: p.decision, reason: p.reason_code, transactionId: p.transaction_id, card: p.req_card_number ? p.req_card_number.slice(-4) : undefined, cardType: p.req_card_type, amount: p.auth_amount || p.req_amount, at: Date.now() };
  const nd = { ...d, paid: ok || !!d.paid, payRef: ok ? p.transaction_id : d.payRef, paidAt: ok ? Date.now() : d.paidAt, payment: { ...(d.payment || {}), ...pay, attempts: ((d.payment && d.payment.attempts) || 0) + 1 } };
  await sbPatchOrder(env, id, { data: nd });
  if (ok && !d.paid) { try { await Promise.all([sendMail(env, { kind: 'shop', ...orderEmail({ ...nd, id }, 'paid') }), pushStaff(env, { title: `💳 Paid · ${id}`, body: `$${(+nd.total || 0).toFixed(0)} received online`, tag: 'paid-' + id })]); } catch (e) {} }
  return { ok, id };
}
