// GET /api/dhl/cities?country=AE&q=dub[&postal=] (staff) → DHL's own list of delivery places that match,
// so the city (and postcode) are picked from DHL's list instead of typed — fewer "address not found" errors.
import { dhlConfigured, dhlFetch } from '../../_lib/dhl.js';
import { staffFrom } from '../../_lib/staffauth.js';
import { J, preflight } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestGet({ request, env }) {
  // Staff: from 2 letters. Customers (app checkout): from 3 letters, answers cached for a day, so DHL is not called again and again.
  const u = new URL(request.url); const country = String(u.searchParams.get('country') || '').toUpperCase();
  const q = String(u.searchParams.get('q') || '').trim().slice(0, 45); const postal = String(u.searchParams.get('postal') || '').trim().slice(0, 12);
  const staff = request.headers.get('Authorization') ? await staffFrom(env, request) : null;
  if (!dhlConfigured(env)) return J({ places: [], error: 'DHL is not connected yet.' }, 503);
  if (!/^[A-Z]{2}$/.test(country) || country === 'LB' || (q.length < (staff ? 2 : 3) && !postal)) return J({ places: [] });
  const cacheKey = new Request(`https://cache.qasr/dhl-cities/${country}/${encodeURIComponent(q.toLowerCase())}/${encodeURIComponent(postal)}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) { const hit = await cache.match(cacheKey); if (hit) return J(await hit.json()); }
  const p = new URLSearchParams({ type: 'delivery', countryCode: country, strictValidation: 'false' });
  if (q) p.set('cityName', q); if (postal) p.set('postalCode', postal);
  const r = await dhlFetch(env, 'GET', '/address-validate?' + p.toString());
  if (!r.ok) return J({ places: [], note: (r.json && (r.json.detail || r.json.title)) || 'HTTP ' + r.status });
  const seen = new Set(); const places = [];
  for (const a of (r.json && r.json.address) || []) {
    const city = String(a.cityName || '').trim(); const pc = String(a.postalCode || '').trim(); const key = (city + '|' + pc).toLowerCase();
    if (!city || seen.has(key)) continue; seen.add(key); places.push({ city, postal: pc, area: a.countyName || '', sa: a.serviceArea && a.serviceArea.code || '' });
    if (places.length >= 25) break;
  }
  const out = { places };
  if (cache) await cache.put(cacheKey, new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=86400' } }));
  return J(out);
}
