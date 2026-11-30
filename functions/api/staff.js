// POST /api/staff  { email, name, role, password }  — owner/manager creates a staff login directly (no e-mail confirmation needed).
// Caller must send their own Supabase session token: Authorization: Bearer <access_token>. Needs SUPABASE_SERVICE_KEY.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
export async function onRequestPost({ request, env }) {
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = env.SUPABASE_SERVICE_KEY;
  if (!key) return J({ error: 'not configured: SUPABASE_SERVICE_KEY' }, 503);
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return J({ error: 'sign in first' }, 401);
  const me = await fetch(`${url}/auth/v1/user`, { headers: { apikey: key, Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : null);
  if (!me || !me.email) return J({ error: 'invalid session' }, 401);
  const H = { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  const caller = await fetch(`${url}/rest/v1/staff?email=eq.${encodeURIComponent(me.email.toLowerCase())}&select=role`, { headers: H }).then(r => r.json());
  if (!caller[0] || !['owner', 'manager'].includes(caller[0].role)) return J({ error: 'only an owner or manager can add staff' }, 403);
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || ''), name = String(b.name || '').trim(), role = ['owner', 'manager', 'staff'].includes(b.role) ? b.role : 'staff';
  if (!/^\S+@\S+\.\S+$/.test(email)) return J({ error: 'invalid e-mail' }, 400);
  if (password.length < 8) return J({ error: 'password: at least 8 characters' }, 400);
  if (role === 'owner' && caller[0].role !== 'owner') return J({ error: 'only an owner can add owners' }, 403);
  // create (or update password of) the auth user, confirmed
  let r = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers: H, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name } }) });
  let u = await r.json();
  if (!r.ok) {
    if (/already|exists|registered/i.test(u.msg || u.message || u.error_description || '')) {
      const list = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=1000`, { headers: H }).then(x => x.json());
      const ex = (list.users || []).find(x => (x.email || '').toLowerCase() === email);
      if (!ex) return J({ error: 'user exists but not found' }, 500);
      r = await fetch(`${url}/auth/v1/admin/users/${ex.id}`, { method: 'PUT', headers: H, body: JSON.stringify({ password, email_confirm: true }) }); u = await r.json();
      if (!r.ok) return J({ error: u.msg || u.message || 'update failed' }, 500);
    } else return J({ error: u.msg || u.message || 'create failed' }, 500);
  }
  await fetch(`${url}/rest/v1/staff`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email, name: name || null, role }) });
  return J({ ok: true, email, role });
}
