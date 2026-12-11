// POST /api/dhl/manual (owner/manager) → a DHL shipment that did not come through the app or website
// (WhatsApp / phone / walk-in order, a gift, samples) — everything the owner used to do in MyDHL+.
// body: { receiver:{name,phone,email,country,city,postal,address}, contents, value, weightKg, dims?, productCode?, pickup?, pickupDate?, readyTime?, paid?, charged? }
import { dhlConfigured } from '../../_lib/dhl.js';
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { J, preflight } from './_common.js';
import { shipAndSave } from './ship.js';
export const onRequestOptions = preflight;
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || !['owner', 'manager', 'staff_intl', 'staff_all'].includes(me.role)) return J({ error: 'Only the owner, a manager or international staff can create DHL shipments.' }, 403);
  if (!dhlConfigured(env)) return J({ error: 'DHL is not connected yet (API keys missing).' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const r = b.receiver || {};
  const rc = { name: txt(r.name, 45), phone: txt(r.phone, 25), email: txt(r.email, 80), country: txt(r.country, 2).toUpperCase(), city: txt(r.city, 45), postal: txt(r.postal, 12), address: txt(r.address, 135) };
  if (!rc.name || rc.phone.replace(/\D/g, '').length < 6) return J({ error: 'Receiver name and phone are required.' }, 400);
  if (!/^[A-Z]{2}$/.test(rc.country) || rc.country === 'LB') return J({ error: 'Pick the destination country.' }, 400);
  if (rc.city.length < 2 || rc.address.length < 4) return J({ error: 'City and street address are required.' }, 400);
  const w = +b.weightKg; if (!(w > 0 && w <= 300)) return J({ error: 'Weight must be between 0.1 and 300 kg.' }, 400);
  const value = +b.value; if (!(value > 0 && value < 100000)) return J({ error: 'Declared value (USD) is required for customs.' }, 400);
  const contents = txt(b.contents, 70) || 'Lebanese sweets';
  const ts = Date.now(); const id = 'S' + String(Math.floor(1e6 + Math.random() * 9e6));
  const data = { id, type: 'intl', branch: 'intl', source: 'staff', status: 'accepted', ts, country: rc.country, city: rc.city, postal: rc.postal, weight: w, weightKg: w,
    lines: [{ id: 'manual', name: contents, qty: 1, price: value }], customer: { name: rc.name, phone: rc.phone, email: rc.email || undefined, address: rc.address },
    total: Math.max(0, +b.charged || 0), delivery: 0, pay: 'cash', paid: !!b.paid, manual: { by: me.email, at: ts }, notes: txt(b.notes, 200) || undefined,
    history: [{ s: 'accepted', by: me.email, ts }] };
  const c = sbCfg(env);
  const ins = await fetch(`${c.url}/rest/v1/orders`, { method: 'POST', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'return=representation' },
    body: JSON.stringify({ id, status: 'accepted', branch: 'intl', type: 'intl', source: 'staff', customer_phone: rc.phone, customer_name: rc.name, total: data.total, ts, data }) });
  if (!ins.ok) return J({ error: 'Could not save the shipment (' + ins.status + ')' }, 500);
  const row = (await ins.json())[0];
  try { return J({ id, ...(await shipAndSave(env, row, me, { ...b, declaredValue: value, description: contents, weightKg: w })) }); }
  catch (e) { return J({ id, saved: true, error: 'DHL: ' + String(e.message || e).slice(0, 300) }, 424); }
}
