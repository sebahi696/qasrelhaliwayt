// POST /api/dhl/pickup (owner/manager)
//   { orders:[ids], date, readyTime, closeTime } → books ONE courier pickup at the shop for these shipments
//   { cancel: true, order } → cancels that shipment's booked pickup
import { dhlConfigured, dhlPickup, dhlCancelPickup } from '../../_lib/dhl.js';
import { staffFrom } from '../../_lib/staffauth.js';
import { J, preflight, getOrder, patchOrderData } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager', 'staff_intl', 'staff_all'].includes(me.role)) return J({ error: 'Only the owner, a manager or international staff can book DHL pickups.' }, 403);
  if (!dhlConfigured(env)) return J({ error: 'DHL is not connected yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  if (b.cancel) {
    const row = await getOrder(env, String(b.order || '')); const d = row && row.data && row.data.dhl;
    if (!d || !d.pickup) return J({ error: 'No pickup booked for this shipment.' }, 404);
    try { await dhlCancelPickup(env, d.pickup, me.email); } catch (e) { return J({ error: 'DHL: ' + String(e.message || e).slice(0, 300) }, 424); }
    const dhl = { ...d, pickup: null, pickupDate: null, pickupCancelled: { id: d.pickup, by: me.email, at: Date.now() } };
    await patchOrderData(env, row, { dhl }); return J({ ok: true, dhl });
  }
  const ids = (Array.isArray(b.orders) ? b.orders : []).map(String).filter(x => /^[A-Z0-9]{4,16}$/.test(x)).slice(0, 30);
  if (!ids.length) return J({ error: 'Pick the shipments to collect.' }, 400);
  const rows = (await Promise.all(ids.map(id => getOrder(env, id)))).filter(r => r && r.data && r.data.dhl && r.data.dhl.awb);
  if (!rows.length) return J({ error: 'None of these shipments has a DHL label yet.' }, 409);
  try {
    const p = await dhlPickup(env, { date: b.date, readyTime: b.readyTime, closeTime: b.closeTime, packages: rows.map(r => ({ weight: r.data.dhl.weight || r.data.weight || 1 })), remark: rows.map(r => r.data.dhl.awb).join(' ') });
    for (const r of rows) await patchOrderData(env, r, { dhl: { ...r.data.dhl, pickup: p.pickup, pickupDate: p.date } });
    return J({ ok: true, ...p, orders: rows.map(r => r.id) });
  } catch (e) { return J({ error: 'DHL: ' + String(e.message || e).slice(0, 300) }, 424); }
}
