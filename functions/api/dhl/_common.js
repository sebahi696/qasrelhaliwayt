import { sbCfg } from '../../_lib/staffauth.js';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
export const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors } });
export const preflight = () => new Response(null, { headers: cors });
export async function getOrder(env, id) { const c = sbCfg(env); const r = await fetch(`${c.url}/rest/v1/orders?id=eq.${encodeURIComponent(id)}&select=*`, { headers: c.H }); return r.ok ? (await r.json())[0] || null : null; }
export async function patchOrderData(env, row, extra) { const c = sbCfg(env);
  return fetch(`${c.url}/rest/v1/orders?id=eq.${encodeURIComponent(row.id)}`, { method: 'PATCH', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ data: { ...(row.data || {}), ...extra } }) }).then(r => r.ok); }
export async function settings(env) { const c = sbCfg(env);
  const r = await fetch(`${c.url}/rest/v1/config?kind=eq.settings&key=eq.global&select=data`, { headers: c.H }).then(x => x.ok ? x.json() : []).catch(() => []);
  return { dhlLive: false, dhlMarkupPct: 0, dhlHandling: 0, ...((r[0] && r[0].data) || {}) }; }
