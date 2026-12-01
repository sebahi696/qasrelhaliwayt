// GET /api/pay/status → { enabled, env }. With ?check=1 it also creates a throw-away $1 session to prove the areeba credentials work.
import { configured, createSession, json } from '../../_lib/cybs.js';
export async function onRequestGet({ request, env }) {
  const u = new URL(request.url); const enabled = configured(env) && !!env.SUPABASE_SERVICE_KEY; const out = { enabled, env: env.CYBS_ENV === 'prod' ? 'prod' : 'test' };
  if (u.searchParams.get('check') && enabled) {
    try { const jwt = await createSession(env, { amount: 1, orderId: 'QCHECK', origin: u.origin }); out.session = 'ok'; out.jwtLen = jwt.length; }
    catch (e) { out.session = 'error'; out.error = String(e.message || e).slice(0, 400); }
  }
  return json(out);
}
