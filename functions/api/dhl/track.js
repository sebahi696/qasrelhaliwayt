// GET /api/dhl/track?order=ID → { awb, link, status?, events? } — live status when DHL is connected, otherwise just the dhl.com link
import { dhlConfigured, dhlTrack, trackLink } from '../../_lib/dhl.js';
import { J, preflight, getOrder } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestGet({ request, env }) {
  const id = new URL(request.url).searchParams.get('order') || '';
  if (!/^[A-Z0-9]{4,16}$/.test(id)) return J({ error: 'order?' }, 400);
  const row = await getOrder(env, id); const awb = row && row.data && row.data.dhl && row.data.dhl.awb;
  if (!awb) return J({ awb: null });
  const out = { awb, link: trackLink(awb) };
  if (dhlConfigured(env)) { try { const t = await dhlTrack(env, awb); out.status = t.status; out.events = t.events.slice(0, 15); } catch (e) { out.error = String(e.message || e).slice(0, 120); } }
  return J(out);
}
