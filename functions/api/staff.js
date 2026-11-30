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
  // 1) public sign-up with the chosen password (anon key), 2) confirm the e-mail via a security-definer RPC (service key)
  let r = await fetch(`${url}/auth/v1/signup`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ email, password, data: { name } }) });
  let u = await r.json().catch(() => ({}));
  if (!r.ok) return J({ error: 'sign-up: ' + (u.msg || u.message || u.error_description || JSON.stringify(u).slice(0, 160)) }, 500);
  const existed = Array.isArray(u.identities) ? u.identities.length === 0 : (u.user && Array.isArray(u.user.identities) && u.user.identities.length === 0);
  const c = await fetch(`${url}/rest/v1/rpc/confirm_staff_user`, { method: 'POST', headers: H, body: JSON.stringify({ p_email: email }) });
  if (!c.ok) return J({ error: 'confirm: ' + (await c.text()).slice(0, 160) }, 500);
  const st = await fetch(`${url}/rest/v1/staff`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify({ email, name: name || null, role }) });
  if (!st.ok) return J({ error: 'staff table: ' + (await st.text()).slice(0, 160) }, 500);
  return J({ ok: true, email, role, existed, note: existed ? 'This e-mail already had a login; its old password still applies. Ask them to use "Forgot password" or tell me to reset it.' : undefined });
}
