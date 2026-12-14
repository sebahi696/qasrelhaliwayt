// POST /api/dhl/quote { country, city, postal, weightKg } (staff) → every DHL service for that address:
// DHL's cost to the shop and the customer price (owner markup % + handling + country extra). For quoting customers on the phone.
import { dhlConfigured, dhlRates } from '../../_lib/dhl.js';
import { staffFrom } from '../../_lib/staffauth.js';
import { liveCatalog } from '../../_lib/pricing.js';
import { J, preflight, settings } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me) return J({ error: 'Staff only' }, 403);
  if (!dhlConfigured(env)) return J({ error: 'DHL is not connected yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const country = String(b.country || '').toUpperCase(); if (!/^[A-Z]{2}$/.test(country) || country === 'LB') return J({ error: 'Pick a country' }, 400);
  const city = String(b.city || '').trim(); if (city.length < 2) return J({ error: 'Type the city' }, 400);
  const w = +b.weightKg; if (!(w > 0 && w <= 300)) return J({ error: 'Weight must be between 0.1 and 300 kg' }, 400);
  try {
    const [r, s, C] = await Promise.all([dhlRates(env, { country, city, postal: b.postal, weightKg: w }), settings(env), liveCatalog(env)]);
    const cc = C.intl.countries.find(x => x.code === country) || {}; const extra = Math.max(0, +cc.extra || 0);
    const sell = p => Math.ceil((p * (1 + (+s.dhlMarkupPct || 0) / 100) + (+s.dhlHandling || 0) + extra) * 100 - 1e-6) / 100;
    return J({ ok: true, weight: r.weight, markupPct: +s.dhlMarkupPct || 0, handling: +s.dhlHandling || 0, extra,
      products: r.products.map(p => ({ code: p.code, name: p.name, cost: p.price, currency: p.currency, customer: sell(p.price), eta: p.eta })) });
  } catch (e) { return J({ error: 'DHL: ' + String(e.message || e).slice(0, 300) }, 424); }
}
