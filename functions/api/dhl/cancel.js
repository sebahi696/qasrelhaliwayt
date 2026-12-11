// POST /api/dhl/cancel { order } (owner/manager) → cancels a DHL shipment that has not left the shop:
// cancels its pickup (if booked) and clears the waybill so a new label can be made. DHL only bills a label once
// the parcel is scanned, so an unused label costs nothing — just don't hand that parcel over.
import { dhlConfigured, dhlCancelPickup } from '../../_lib/dhl.js';
import { staffFrom } from '../../_lib/staffauth.js';
import { J, preflight, getOrder, patchOrderData } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager'].includes(me.role)) return J({ error: 'Only an owner or manager can cancel DHL shipments.' }, 403);
  let b = {}; try { b = await request.json(); } catch {}
  const row = await getOrder(env, String(b.order || '')); const d = row && row.data && row.data.dhl;
  if (!d || !d.awb) return J({ error: 'This order has no DHL shipment.' }, 404);
  if (['onTheWay', 'delivered'].includes(row.status)) return J({ error: 'Already handed to DHL — it can no longer be cancelled here. Call DHL.' }, 409);
  let pickupNote = null;
  if (d.pickup && dhlConfigured(env)) { try { await dhlCancelPickup(env, d.pickup, me.email); pickupNote = 'cancelled'; } catch (e) { pickupNote = 'failed: ' + String(e.message || e).slice(0, 120); } }
  const history = [...(d.history || []), { awb: d.awb, pickup: d.pickup || null, cancelledBy: me.email, at: Date.now(), pickupNote }];
  await patchOrderData(env, row, { dhl: { history } });
  return J({ ok: true, pickup: pickupNote, history });
}
