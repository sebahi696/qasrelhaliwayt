// POST /api/staff  { email, name, role, password }  — owner/manager creates a staff login directly (no e-mail confirmation needed).
// Caller must send their own Supabase session token: Authorization: Bearer <access_token>. Needs SUPABASE_SERVICE_KEY.
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
export async function onRequestPost({ request, env }) {
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = env.SUPABASE_SERVICE_KEY;
  if (!key) return J({ error: 'not configured: SUPABASE_SERVICE_KEY' }, 503);
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return J({ error: 'sign in first' }, 401);
  const anon = env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi';
  // who is calling? ask the DB with the caller's own token (security-definer RPC), not with the service key
  const roleRes = await fetch(`${url}/rest/v1/rpc/staff_role`, { method: 'POST', headers: { apikey: anon, Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}' });
  const roleTxt = await roleRes.text(); let myRole = null; try { myRole = JSON.parse(roleTxt); } catch (e) {}
  if (!roleRes.ok) return J({ error: 'session check failed: ' + roleTxt.slice(0, 120) }, 401);
  if (!['owner', 'manager'].includes(myRole)) return J({ error: `only an owner or manager can add staff (you: ${myRole || 'not staff'})` }, 403);
  const caller = [{ role: myRole }];
  const H = { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' };
  // GoTrue admin endpoints reject a non-JWT bearer: new-style secret keys go in `apikey` only
  const A = { apikey: key, 'content-type': 'application/json' };
  let b; try { b = await request.json(); } catch (e) { return J({ error: 'bad json' }, 400); }
  const email = String(b.email || '').trim().toLowerCase(), password = String(b.password || ''), name = String(b.name || '').trim(), role = ['owner', 'manager', 'staff'].includes(b.role) ? b.role : 'staff';
  if (!/^\S+@\S+\.\S+$/.test(email)) return J({ error: 'invalid e-mail' }, 400);
  if (password.length < 8) return J({ error: 'password: at least 8 characters' }, 400);
  if (role === 'owner' && caller[0].role !== 'owner') return J({ error: 'only an owner can add owners' }, 403);
  // create (or update password of) the auth user, confirmed
  let r = await fetch(`${url}/auth/v1/admin/users`, { method: 'POST', headers: A, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name } }) });
  let u = await r.json();
  if (!r.ok) {
    if (/already|exists|registered/i.test(u.msg || u.message || u.error_description || '')) {
      const list = await fetch(`${url}/auth/v1/admin/users?page=1&per_page=1000`, { headers: A }).then(x => x.json());
      const ex = (list.users || []).find(x => (x.email || '').toLowerCase() === email);
      if (!ex) return J({ error: 'user exists but not found' }, 500);
      r = await fetch(`${url}/auth/v1/admin/users/${ex.id}`, { method: 'PUT', headers: A, body: JSON.stringify({ password, email_confirm: true }) }); u = await r.json();
      if (!r.ok) return J({ error: u.msg || u.message || 'update failed' }, 500);
    } else return J({ error: 'auth admin: ' + (u.msg || u.message || u.error_description || JSON.stringify(u).slice(0, 160)) }, 500);
  }
  const st = await fetch(`${url}/rest/v1/staff`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email, name: name || null, role }) });
  if (!st.ok) return J({ error: 'staff table: ' + (await st.text()).slice(0, 160) }, 500);
  return J({ ok: true, email, role });
}
