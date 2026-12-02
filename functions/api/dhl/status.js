// GET /api/dhl/status → { configured, env, account, live }   ?check=1 also asks DHL for a sample price (Beirut → Dubai, 1 kg)
import { dhlConfigured, dhlCreds, dhlRates } from '../../_lib/dhl.js';
import { J, preflight, settings } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestGet({ request, env }) {
  const c = dhlCreds(env); const s = await settings(env);
  const out = { configured: dhlConfigured(env), env: c.prod ? 'production' : 'test', account: c.account, live: !!s.dhlLive };
  if (new URL(request.url).searchParams.get('check') && out.configured) {
    try { const r = await dhlRates(env, { country: 'AE', city: 'Dubai', weightKg: 1 }); out.check = { ok: true, products: r.products.slice(0, 3) }; }
    catch (e) { out.check = { ok: false, error: String(e.message || e).slice(0, 300) }; }
  }
  return J(out);
}
