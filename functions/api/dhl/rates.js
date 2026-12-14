// POST /api/dhl/rates { country, city, postal, weightKg } → { live:true, quote:{country,weight,price,code,name,eta,exp,sig} } or { live:false }
// The quote is signed; checkout sends it back with the order and the server price check accepts only an untouched quote.
import { dhlConfigured, dhlRates, signQuote } from '../../_lib/dhl.js';
import { J, preflight, settings } from './_common.js';
import { liveCatalog } from '../../_lib/pricing.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  if (!dhlConfigured(env)) return J({ live: false, reason: 'not configured' });
  let b = {}; try { b = await request.json(); } catch {}
  const s = await settings(env); if (!s.dhlLive && b.test !== true) return J({ live: false, reason: 'off' }); // test: owner's international test mode
  const country = String(b.country || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(country) || country === 'LB') return J({ live: false, reason: 'country' });
  const city = String(b.city || '').trim(); if (city.length < 2) return J({ live: false, reason: 'city' });
  // Same address + weight within 30 minutes → same signed quote from the edge cache (protects the DHL quota from abuse)
  const w2 = Math.max(0.5, Math.ceil((+b.weightKg || 1) * 2) / 2);
  const ck = new Request(`https://cache.qasr/dhl-rate/${country}/${encodeURIComponent(city.toLowerCase())}/${encodeURIComponent(String(b.postal || '').trim().toLowerCase())}/${w2}`);
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  if (cache) { const hit = await cache.match(ck); if (hit) { const j = await hit.json(); if (j.quote && j.quote.exp > Date.now() + 3600e3) return J(j); } }
  try {
    const r = await dhlRates(env, { country, city, postal: b.postal, weightKg: b.weightKg });
    const p = r.products.find(x => x.code === 'P') || r.products[0];
    if (!p) return J({ live: false, reason: 'no product' });
    if (p.currency && p.currency !== 'USD') return J({ live: false, reason: 'currency ' + p.currency });
    // Customer price = DHL's real price + owner's markup % + handling per order + optional extra for this country (panel → International)
    const C = await liveCatalog(env); const cc = C.intl.countries.find(x => x.code === country);
    if (!cc || cc.enabled === false) return J({ live: false, reason: 'country off' });
    const price = Math.ceil((p.price * (1 + (+s.dhlMarkupPct || 0) / 100) + (+s.dhlHandling || 0) + Math.max(0, +cc.extra || 0)) * 100 - 1e-6) / 100;
    const quote = await signQuote(env, { country, weight: r.weight, price, code: p.code, name: p.name, eta: p.eta || null, exp: Date.now() + 3 * 3600e3 });
    if (cache) await cache.put(ck, new Response(JSON.stringify({ live: true, quote }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=1800' } }));
    return J({ live: true, quote });
  } catch (e) { return J({ live: false, reason: 'dhl', error: String(e.message || e).slice(0, 200) }); }
}
