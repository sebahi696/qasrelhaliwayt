// POST /api/pay/cash {order} — customer chose to pay cash after an unfinished card attempt. Only for unpaid, non-cancelled orders.
import { sbGetOrder, sbPatchOrder, json } from '../../_lib/cybs.js';
export async function onRequestPost({ request, env }) {
  let b = {}; try { b = await request.json(); } catch {}
  const id = String(b.order || '').trim(); if (!/^[A-Z0-9]{4,16}$/.test(id)) return json({ error: 'Bad order id' }, 400);
  const row = await sbGetOrder(env, id); if (!row) return json({ error: 'Order not found' }, 404);
  const d = row.data || {}; if (d.paid) return json({ ok: false, error: 'already paid' }, 409); if (row.status === 'cancelled') return json({ ok: false, error: 'cancelled' }, 410);
  if (d.type === 'intl') return json({ ok: false, error: 'card only' }, 409);
  await sbPatchOrder(env, id, { data: { ...d, pay: 'cash', payment: { ...(d.payment || {}), switchedToCash: Date.now() } } });
  return json({ ok: true });
}
