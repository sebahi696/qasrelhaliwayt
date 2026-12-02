// Staff Android app ("Qasr Staff") — background ringing for new orders.
//   POST   /api/ring  (Authorization: Bearer <staff session>)  → { token }   register this phone
//   GET    /api/ring  (X-Ring-Token)                            → { pending:[…] } orders still waiting to be accepted
//   DELETE /api/ring  (X-Ring-Token)                            → unregister this phone
// Device tokens are stored hashed in public.ring_devices (service key only). Removing a staff login stops their phones.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Ring-Token' };
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors } });
export const onRequestOptions = () => new Response(null, { headers: cors });

const clean = s => String(s || '').replace(/[^\x21-\x7e]/g, '');
const cfg = env => { const svc = clean(env.SUPABASE_SERVICE_KEY); return { url: env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co',
  anon: env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi', svc, H: svc.startsWith('sb_') ? { apikey: svc } : { apikey: svc, Authorization: `Bearer ${svc}` } }; };
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');

async function device(env, req) {
  const c = cfg(env); const tok = clean(req.headers.get('X-Ring-Token')); if (tok.length < 32) return null;
  const h = await sha(tok);
  const rows = await fetch(`${c.url}/rest/v1/ring_devices?token_hash=eq.${h}&select=token_hash,email,last_seen`, { headers: c.H }).then(r => r.ok ? r.json() : []);
  const d = rows[0]; if (!d) return null;
  const staff = await fetch(`${c.url}/rest/v1/staff?email=eq.${encodeURIComponent(d.email)}&select=role`, { headers: c.H }).then(r => r.ok ? r.json() : []);
  if (!staff[0]) return null;                                    // staff login removed → phone stops
  return { ...d, c };
}

export async function onRequestPost({ request, env }) {
  const c = cfg(env); if (!c.svc) return J({ error: 'not configured' }, 503);
  const bearer = clean((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  const me = bearer ? await fetch(`${c.url}/auth/v1/user`, { headers: { apikey: c.anon, Authorization: `Bearer ${bearer}` } }).then(r => r.ok ? r.json() : null) : null;
  const email = me && String(me.email || '').toLowerCase(); if (!email) return J({ error: 'sign in first' }, 401);
  const staff = await fetch(`${c.url}/rest/v1/staff?email=eq.${encodeURIComponent(email)}&select=role`, { headers: c.H }).then(r => r.ok ? r.json() : []);
  if (!staff[0]) return J({ error: 'not a staff login' }, 403);
  let b = {}; try { b = await request.json(); } catch {}
  const token = [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, '0')).join('');
  const r = await fetch(`${c.url}/rest/v1/ring_devices`, { method: 'POST', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify({ token_hash: await sha(token), email, label: String(b.label || 'Android').slice(0, 80), last_seen: new Date().toISOString() }) });
  if (!r.ok) return J({ error: 'could not register', detail: (await r.text()).slice(0, 120) }, 424);
  return J({ token, email });
}

export async function onRequestGet(ctx) {
  const { request, env } = ctx; const d = await device(env, request); if (!d) return J({ error: 'unknown device' }, 401);
  const { c } = d;
  const rows = await fetch(`${c.url}/rest/v1/orders?status=eq.received&select=id,branch,type,customer_name,total,ts&order=ts.desc&limit=20`, { headers: c.H }).then(r => r.ok ? r.json() : null);
  if (!rows) return J({ error: 'db' }, 424);
  if (!d.last_seen || Date.now() - Date.parse(d.last_seen) > 5 * 60 * 1000) {     // heartbeat at most every 5 minutes
    const p = fetch(`${c.url}/rest/v1/ring_devices?token_hash=eq.${d.token_hash}`, { method: 'PATCH', headers: { ...c.H, 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ last_seen: new Date().toISOString() }) }).catch(() => {});
    if (ctx.waitUntil) ctx.waitUntil(p);
  }
  return J({ pending: rows, now: Date.now() });
}

export async function onRequestDelete({ request, env }) {
  const d = await device(env, request); if (!d) return J({ ok: true });
  await fetch(`${d.c.url}/rest/v1/ring_devices?token_hash=eq.${d.token_hash}`, { method: 'DELETE', headers: d.c.H });
  return J({ ok: true });
}
