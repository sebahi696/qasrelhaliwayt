// Who is calling? Verifies a staff panel session (Authorization: Bearer <supabase access token>) → { email, role } or null.
const clean = s => String(s || '').replace(/[^\x21-\x7e]/g, '');
export const sbCfg = env => { const svc = clean(env.SUPABASE_SERVICE_KEY); return { url: env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co',
  anon: env.SUPABASE_ANON_KEY || 'sb_publishable_dfgRQB2SRW-3JNyAYRF9CA_T1bvn4Gi', svc, H: svc.startsWith('sb_') ? { apikey: svc } : { apikey: svc, Authorization: `Bearer ${svc}` } }; };
export async function staffFrom(env, request) {
  const c = sbCfg(env); const bearer = clean((request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  if (!bearer || !c.svc) return null;
  const me = await fetch(`${c.url}/auth/v1/user`, { headers: { apikey: c.anon, Authorization: `Bearer ${bearer}` } }).then(r => r.ok ? r.json() : null).catch(() => null);
  const email = me && String(me.email || '').toLowerCase(); if (!email) return null;
  const rows = await fetch(`${c.url}/rest/v1/staff?email=eq.${encodeURIComponent(email)}&select=role`, { headers: c.H }).then(r => r.ok ? r.json() : []).catch(() => []);
  return rows[0] ? { email, role: rows[0].role } : null;
}
