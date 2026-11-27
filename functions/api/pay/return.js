// Customer comes back here from Cybersource (POST with the signed result) → verify → redirect to the site/app with a clean status.
import { verify, parseForm } from '../../_lib/cybs.js';
import { applyResult } from './notify.js';
function dest(origin, { back, lang, status, id }) {
  return back === 'app' ? `${origin}/app/#pay-${status}-${id || ''}` : `${origin}/${lang}/shop/checkout/?pay=${status}&order=${encodeURIComponent(id || '')}`;
}
export async function onRequestPost({ request, env }) {
  const u = new URL(request.url); const lang = u.searchParams.get('lang') === 'ar' ? 'ar' : 'en'; const back = u.searchParams.get('back') === 'app' ? 'app' : 'site';
  const p = await parseForm(request);
  if (u.searchParams.get('cancel')) return Response.redirect(dest(u.origin, { back, lang, status: 'cancel', id: p.req_reference_number }), 302);
  if (!(await verify(p, env.CYBS_SECRET_KEY))) return Response.redirect(dest(u.origin, { back, lang, status: 'error', id: p.req_reference_number }), 302);
  const r = await applyResult(env, p); // idempotent with notify
  return Response.redirect(dest(u.origin, { back, lang, status: r && r.ok ? 'ok' : 'declined', id: p.req_reference_number }), 302);
}
export async function onRequestGet({ request }) {
  const u = new URL(request.url); const lang = u.searchParams.get('lang') === 'ar' ? 'ar' : 'en'; const back = u.searchParams.get('back') === 'app' ? 'app' : 'site';
  return Response.redirect(dest(u.origin, { back, lang, status: u.searchParams.get('already') ? 'ok' : 'cancel', id: u.searchParams.get('order') }), 302);
}
