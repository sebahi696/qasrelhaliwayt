// Staff logins from the panel. Caller = a signed-in owner/manager (their session token in Authorization).
//   POST   { email, name, role, password }  → create login (or reset its password) + approve as staff
//   DELETE { email }                        → remove login + staff access
// Needs SUPABASE_SERVICE_KEY. Uses DB functions create_staff_login / delete_staff_login (no Auth admin API, no e-mails).
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
async function ctx(request, env) {
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  const anon = env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi';
  if (!key) return { err: J({ error: 'not configured: SUPABASE_SERVICE_KEY' }, 503) };
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return { err: J({ error: 'sign in first' }, 401) };
  const r = await fetch(`${url}/rest/v1/rpc/staff_role`, { method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}' });
  const txt = await r.text(); let role = null; try { role = JSON.parse(txt); } catch (e) {}
  if (!r.ok) return { err: J({ error: 'session check failed: ' + txt.slice(0, 120) }, 401) };
  if (role !== 'owner') return { err: J({ error: `only an owner can manage staff logins (you: ${role || 'not staff'})` }, 403) };
  const me = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } }).then(x => x.ok ? x.json() : null);
  const H = key.startsWith('sb_') ? { apikey: key, 'content-type': 'application/json' } : { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const rpc = async (fn, body) => { const x = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) }); const t = await x.text(); if (!x.ok) throw new Error((JSON.parse(t).message || t).slice(0, 160)); try { return JSON.parse(t); } catch (e) { return t; } };
  return { url, H, rpc, role, myEmail: (me && me.email || '').toLowerCase() };
}
export async function onRequestPost({ request, env }) {
  const c = await ctx(request, env); if (c.err) return c.err;
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || ''), name = String(b.name || '').trim(), role = ['owner', 'manager', 'staff', 'staff_intl', 'staff_all'].includes(b.role) ? b.role : 'staff';
  if (!/^\S+@\S+\.\S+$/.test(email)) return J({ error: 'invalid e-mail' }, 400);
  if (password.length < 8) return J({ error: 'password: at least 8 characters' }, 400);
  const existing = await fetch(`${c.url}/rest/v1/staff?email=eq.${encodeURIComponent(email)}&select=role`, { headers: c.H }).then(x => x.json()).catch(() => []);
  if (existing[0] && existing[0].role === 'owner' && role !== 'owner') { const owners = await fetch(`${c.url}/rest/v1/staff?role=eq.owner&select=email`, { headers: c.H }).then(x => x.json()).catch(() => []); if (owners.length <= 1) return J({ error: 'cannot demote the last owner' }, 400); }
  try {
    const result = await rpcSafe(c, 'create_staff_login', { p_email: email, p_password: password, p_name: name });
    const st = await fetch(`${c.url}/rest/v1/staff`, { method: 'POST', headers: { ...c.H, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email, name: name || null, role }) });
    if (!st.ok) return J({ error: 'staff table: ' + (await st.text()).slice(0, 160) }, 500);
    return J({ ok: true, email, role, result });
  } catch (e) { return J({ error: e.message }, 500); }
}
export async function onRequestDelete({ request, env }) {
  const c = await ctx(request, env); if (c.err) return c.err;
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const email = String(b.email || '').trim().toLowerCase();
  if (!email) return J({ error: 'e-mail required' }, 400);
  if (email === c.myEmail) return J({ error: 'you cannot remove yourself' }, 400);
  const target = await fetch(`${c.url}/rest/v1/staff?email=eq.${encodeURIComponent(email)}&select=role`, { headers: c.H }).then(x => x.json()).catch(() => []);
  if (target[0] && target[0].role === 'owner' && c.role !== 'owner') return J({ error: 'only an owner can remove an owner' }, 403);
  try { await rpcSafe(c, 'delete_staff_login', { p_email: email }); return J({ ok: true, email }); } catch (e) { return J({ error: e.message }, 500); }
}
async function rpcSafe(c, fn, body) { return c.rpc(fn, body); }
// GET /api/staff → minimal health check (no internals)
export async function onRequestGet({ env }) {
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  if (!key) return J({ configured: false });
  const H = key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
  const r = await fetch(`${url}/rest/v1/staff?select=email&limit=1`, { headers: H }).catch(() => null);
  return J({ configured: !!(r && r.ok) });
}
