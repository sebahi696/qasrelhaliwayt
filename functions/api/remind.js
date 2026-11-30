// GET|POST /api/remind?k=<key> — re-pushes every staff device for orders still "received" (unaccepted) so phones keep alerting.
// Called every 30 s by a pg_cron job in Supabase. Key = first 16 chars of VAPID_PRIVATE_KEY.
import { pushStaff } from '../_lib/push.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
async function run({ request, env }) {
  const u = new URL(request.url); const key = String(env.VAPID_PRIVATE_KEY || '').replace(/[^\x21-\x7e]/g, '').slice(0, 16);
  if (!key || u.searchParams.get('k') !== key) return J({ error: 'forbidden' }, 403);
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const svc = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  if (!svc) return J({ error: 'no service key' }, 503);
  const now = Date.now(); const minAge = 45 * 1000, maxAge = 3 * 3600 * 1000;
  const r = await fetch(`${url}/rest/v1/orders?select=id,total,type,branch,customer_name,ts&status=eq.received&ts=gte.${now - maxAge}&ts=lte.${now - minAge}&order=ts.asc`, { headers: { apikey: svc } });
  if (!r.ok) return J({ error: await r.text() }, 500);
  const rows = await r.json(); if (!rows.length) return J({ ok: true, waiting: 0 });
  const mins = o => Math.round((now - o.ts) / 60000);
  const first = rows[0]; const title = rows.length === 1 ? `⏰ Order ${first.id} waiting ${mins(first)} min · $${(+first.total || 0).toFixed(0)}` : `⏰ ${rows.length} orders waiting — oldest ${mins(first)} min`;
  const body = rows.map(o => `#${o.id} ${o.customer_name || ''} · $${(+o.total || 0).toFixed(0)} · ${o.type === 'intl' ? 'International' : o.type}`).join('\n').slice(0, 240) + '\nTap to accept';
  const res = await pushStaff(env, { title, body, tag: 'waiting', url: './admin.html' });
  return J({ ok: true, waiting: rows.length, ...res });
}
export const onRequestGet = run; export const onRequestPost = run;
