// POST /api/push-test — sends a test push to the calling staff member's own devices (Authorization: Bearer <session token>)
import { pushStaff } from '../_lib/push.js';
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });
export async function onRequestPost({ request, env }) {
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const anon = env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi';
  const token = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, ''); if (!token) return J({ error: 'sign in first' }, 401);
  const me = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } }).then(r => r.ok ? r.json() : null);
  if (!me || !me.email) return J({ error: 'invalid session' }, 401);
  const res = await pushStaff(env, { title: '🔔 Test notification', body: 'Qasr Staff Panel — notifications work on this device', tag: 'test-' + Date.now(), url: './admin.html' }, me.email);
  return J({ ok: true, ...res });
}
