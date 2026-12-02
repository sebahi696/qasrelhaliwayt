// GET /api/dhl/doc?order=ID&type=label|invoice (staff session) → the PDF DHL returned when the shipment was created
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { J, preflight } from './_common.js';
export const onRequestOptions = preflight;
export async function onRequestGet({ request, env }) {
  const me = await staffFrom(env, request); if (!me) return J({ error: 'staff only' }, 403);
  const u = new URL(request.url); const id = u.searchParams.get('order') || ''; const type = u.searchParams.get('type') || 'label';
  const c = sbCfg(env);
  const rows = await fetch(`${c.url}/rest/v1/dhl_docs?order_id=eq.${encodeURIComponent(id)}&type=eq.${encodeURIComponent(type)}&select=content,format`, { headers: c.H }).then(r => r.ok ? r.json() : []);
  if (!rows[0]) return J({ error: 'not found' }, 404);
  const bin = Uint8Array.from(atob(rows[0].content), ch => ch.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${id}-${type}.pdf"`, 'Cache-Control': 'no-store' } });
}
