// POST /api/dhl/cancel { order } (owner/manager) → cancels a DHL shipment that has not left the shop:
// cancels its pickup (if booked) and clears the waybill so a new label can be made. DHL only bills a label once
// the parcel is scanned, so an unused label costs nothing — just don't hand that parcel over.
import { dhlConfigured, dhlCancelPickup } from '../../_lib/dhl.js';
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { J, preflight, getOrder, patchOrderData } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager', 'staff_intl', 'staff_all'].includes(me.role)) return J({ error: 'Only the owner, a manager or international staff can cancel DHL shipments.' }, 403);
  let b = {}; try { b = await request.json(); } catch {}
  const row = await getOrder(env, String(b.order || '')); const d = row && row.data && row.data.dhl;
  if (!d || !d.awb) return J({ error: 'This order has no DHL shipment.' }, 404);
  if (['onTheWay', 'delivered'].includes(row.status)) return J({ error: 'Already handed to DHL — it can no longer be cancelled here. Call DHL.' }, 409);
  let pickupNote = null;
  if (d.pickup && dhlConfigured(env)) { try { await dhlCancelPickup(env, d.pickup, me.email); pickupNote = 'cancelled'; } catch (e) { pickupNote = 'failed: ' + String(e.message || e).slice(0, 120); } }
  const history = [...(d.history || []), { awb: d.awb, pickup: d.pickup || null, cancelledBy: me.email, at: Date.now(), pickupNote }];
  await patchOrderData(env, row, { dhl: { history } });
  // A manual shipment (S…) exists only for its label — cancelling the shipment closes it. App/website orders stay open to re-ship.
  let orderCancelled = false;
  if (row.data && row.data.manual && row.status !== 'cancelled') { const c = sbCfg(env); const h = [...(row.data.history || []), { s: 'cancelled', by: me.email, ts: Date.now() }];
    await fetch(`${c.url}/rest/v1/orders?id=eq.${encodeURIComponent(row.id)}`, { method: 'PATCH', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ status: 'cancelled', data: { ...row.data, dhl: { history }, status: 'cancelled', history: h } }) }); orderCancelled = true; }
  return J({ ok: true, pickup: pickupNote, history, orderCancelled });
}
