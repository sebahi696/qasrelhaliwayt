// POST /api/dhl/ship { order, pickup?:true } (staff panel, owner/manager) → creates the DHL shipment, label + invoice, books pickup.
import { dhlConfigured, dhlShip, trackLink } from '../../_lib/dhl.js';
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { J, preflight, getOrder, patchOrderData } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager', 'staff_intl', 'staff_all'].includes(me.role)) return J({ error: 'Only the owner, a manager or international staff can create DHL shipments.' }, 403);
  if (!dhlConfigured(env)) return J({ error: 'DHL is not connected yet (API keys missing).' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const row = await getOrder(env, String(b.order || '')); if (!row) return J({ error: 'Order not found' }, 404);
  const o = row.data || {};
  if (row.type !== 'intl') return J({ error: 'Only international orders ship with DHL.' }, 409);
  if (o.dhl && o.dhl.awb && !b.again) return J({ error: `Already shipped: ${o.dhl.awb}`, awb: o.dhl.awb }, 409);
  if (o.pay === 'card' && !o.paid) return J({ error: 'This card order is not paid yet.' }, 409);
  try { return J(await shipAndSave(env, row, me, b)); }
  catch (e) { return J({ error: 'DHL: ' + String(e.message || e).slice(0, 300) }, 424); }
}

// Shared by /api/dhl/ship and /api/dhl/manual: create the shipment, store label + invoice, save the waybill on the order.
export async function shipAndSave(env, row, me, b) {
  const o = row.data || {};
  const s = await dhlShip(env, row, { pickup: b.pickup !== false, productCode: /^[A-Z0-9]{1,3}$/.test(String(b.productCode || '')) ? b.productCode : undefined,
    weightKg: +b.weightKg > 0 && +b.weightKg <= 300 ? +b.weightKg : undefined, dims: b.dims, pickupDate: b.pickupDate, readyTime: b.readyTime,
    declaredValue: +b.declaredValue > 0 && +b.declaredValue < 100000 ? +b.declaredValue : undefined, description: b.description });
  const c = sbCfg(env);
  for (const d of s.docs) await fetch(`${c.url}/rest/v1/dhl_docs`, { method: 'POST', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ order_id: row.id, type: d.type, format: d.format, content: d.content }) });
  const dhl = { awb: s.awb, pickup: s.pickup, pickupDate: s.pickupDate, weight: s.weight, box: s.box, product: s.product, declared: s.declared, link: trackLink(s.awb), by: me.email, at: Date.now(), auto: true, history: (o.dhl && o.dhl.history) || undefined };
  await patchOrderData(env, row, { dhl });
  return { ok: true, ...dhl, docs: s.docs.map(d => d.type) };
}
