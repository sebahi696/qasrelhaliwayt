// GET /api/dhl/doc?order=ID&type=label|invoice → the PDF DHL returned when the shipment was created.
//   Staff session (Authorization header), or a share link: &exp=<ms>&sig=<hmac> made by POST /api/dhl/doc (staff),
//   valid 24 hours — to send a label/invoice to DHL, a courier or a colleague without a panel login.
// POST /api/dhl/doc { order, types:['label','invoice'] } (staff) → { links: { label: url, invoice: url }, exp }
import { staffFrom, sbCfg } from '../../_lib/staffauth.js';
import { J, preflight } from './_common.js';
export const onRequestOptions = preflight;
const clean = s => String(s || '').replace(/[^\x21-\x7e]/g, '');
async function sign(env, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clean(env.SUPABASE_SERVICE_KEY) + '|dhl-doc'), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
}
const ok = s => /^[A-Z0-9]{4,16}$/.test(s);
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url); const id = u.searchParams.get('order') || ''; const type = u.searchParams.get('type') === 'invoice' ? 'invoice' : 'label';
  if (!ok(id)) return J({ error: 'order?' }, 400);
  const exp = +u.searchParams.get('exp') || 0, sig = u.searchParams.get('sig') || '';
  let allowed = false;
  if (sig) allowed = exp > Date.now() && exp < Date.now() + 25 * 3600e3 && sig === await sign(env, `${id}|${type}|${exp}`);
  else { const me = await staffFrom(env, request); allowed = !!me && me.role !== 'staff'; }   // Lebanon-only staff don't handle DHL
  if (!allowed) return J({ error: sig ? 'link expired or invalid' : 'staff only' }, 403);
  const c = sbCfg(env);
  const rows = await fetch(`${c.url}/rest/v1/dhl_docs?order_id=eq.${encodeURIComponent(id)}&type=eq.${encodeURIComponent(type)}&select=content,format`, { headers: c.H }).then(r => r.ok ? r.json() : []);
  if (!rows[0]) return J({ error: 'not found' }, 404);
  const bin = Uint8Array.from(atob(rows[0].content), ch => ch.charCodeAt(0));
  return new Response(bin, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="DHL-${type}-${id}.pdf"`, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' } });
}
export async function onRequestPost({ request, env }) {
  const me = await staffFrom(env, request); if (!me || me.role === 'staff') return J({ error: 'staff only' }, 403);
  let b = {}; try { b = await request.json(); } catch {}
  const id = String(b.order || ''); if (!ok(id)) return J({ error: 'order?' }, 400);
  const exp = Date.now() + 24 * 3600e3; const base = new URL(request.url).origin + '/api/dhl/doc';
  const links = {};
  for (const t of ['label', 'invoice']) links[t] = `${base}?order=${id}&type=${t}&exp=${exp}&sig=${await sign(env, `${id}|${t}|${exp}`)}`;
  return J({ ok: true, links, exp });
}
