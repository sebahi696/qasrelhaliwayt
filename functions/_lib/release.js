// Card orders are saved as 'awaiting_payment' — hidden from the staff panel and no alert — until the card payment succeeds
// (or the customer switches to cash). releaseOrder() then turns them into a normal new order ('received', time = now) and alerts the shop.
import { sbGetOrder, sbPatchOrder } from './cybs.js';
import { onRequestPost as notify } from '../api/notify.js';
export const AWAIT = 'awaiting_payment';
export async function releaseOrder(env, id) {
  const row = await sbGetOrder(env, id); if (!row || row.status !== AWAIT) return false;
  const now = Date.now(); const d = row.data || {};
  const hist = Array.isArray(d.history) ? d.history : [];
  const ok = await sbPatchOrder(env, id, { status: 'received', ts: now, data: { ...d, status: 'received', ts: now, placedAt: d.ts || row.ts, releasedAt: now, history: [...hist, { s: 'received', by: d.paid ? 'payment' : 'cash', ts: now }] } });
  if (ok) { try { await notify({ request: new Request('https://internal/api/notify', { method: 'POST', body: JSON.stringify({ order: id }) }), env }); } catch (e) {} }
  return ok;
}
