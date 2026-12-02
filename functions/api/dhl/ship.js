// POST /api/dhl/ship { order, pickup?:true } (staff panel, owner/manager) → creates the DHL shipment, label + invoice, books pickup.
import { dhlConfigured, dhlShip, trackLink } from '../../_lib/dhl.js';
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { J, preflight, getOrder, patchOrderData } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager'].includes(me.role)) return J({ error: 'Only an owner or manager can create DHL shipments.' }, 403);
  if (!dhlConfigured(env)) return J({ error: 'DHL is not connected yet (API keys missing).' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const row = await getOrder(env, String(b.order || '')); if (!row) return J({ error: 'Order not found' }, 404);
  const o = row.data || {};
  if (row.type !== 'intl') return J({ error: 'Only international orders ship with DHL.' }, 409);
  if (o.dhl && o.dhl.awb && !b.again) return J({ error: `Already shipped: ${o.dhl.awb}`, awb: o.dhl.awb }, 409);
  if (o.pay === 'card' && !o.paid) return J({ error: 'This card order is not paid yet.' }, 409);
  try {
    const s = await dhlShip(env, row, { pickup: b.pickup !== false });
    const c = sbCfg(env);
    for (const d of s.docs) await fetch(`${c.url}/rest/v1/dhl_docs`, { method: 'POST', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ order_id: row.id, type: d.type, format: d.format, content: d.content }) });
    const dhl = { awb: s.awb, pickup: s.pickup, link: trackLink(s.awb), by: me.email, at: Date.now(), auto: true };
    await patchOrderData(env, row, { dhl });
    return J({ ok: true, ...dhl, docs: s.docs.map(d => d.type) });
  } catch (e) { return J({ error: 'DHL: ' + String(e.message || e).slice(0, 300) }, 424); }
}
