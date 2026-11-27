// GET /api/pay/start?order=W123456&lang=en&back=site|app
// Looks the order up server-side (amount comes from the DB, never from the browser), signs a Secure Acceptance request
// and returns a tiny page that auto-submits the customer to Cybersource's hosted card page.
import { endpoint, configured, sign, utcNow, sbGetOrder } from '../../_lib/cybs.js';

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url); const id = (u.searchParams.get('order') || '').trim(); const lang = u.searchParams.get('lang') === 'ar' ? 'ar' : 'en'; const back = u.searchParams.get('back') === 'app' ? 'app' : 'site';
  if (!configured(env) || !env.SUPABASE_SERVICE_KEY) return new Response('Online payment is not enabled yet.', { status: 503 });
  if (!/^[A-Z0-9]{4,16}$/.test(id)) return new Response('Bad order id', { status: 400 });
  const row = await sbGetOrder(env, id); if (!row) return new Response('Order not found', { status: 404 });
  const o = row.data || {}; if (row.status === 'cancelled') return new Response('Order cancelled', { status: 410 });
  if (o.paid) return Response.redirect(`${u.origin}/api/pay/return?already=1&order=${id}&lang=${lang}&back=${back}`, 302);
  const c = o.customer || {}; const addr = String(c.address || '').split(',').map(s => s.trim());
  const f = {
    access_key: env.CYBS_ACCESS_KEY, profile_id: env.CYBS_PROFILE_ID, transaction_uuid: crypto.randomUUID(),
    signed_date_time: utcNow(), locale: lang === 'ar' ? 'ar-ae' : 'en-us', transaction_type: 'sale',
    reference_number: id, amount: (Math.round(+row.total * 100) / 100).toFixed(2), currency: 'USD',
    bill_to_forename: (c.name || 'Customer').split(' ')[0], bill_to_surname: (c.name || 'Customer').split(' ').slice(1).join(' ') || '-',
    bill_to_email: c.email || 'qasralhalaweyat@gmail.com', bill_to_phone: String(c.phone || '').replace(/[^\d+]/g, ''),
    bill_to_address_line1: addr[0] || '-', bill_to_address_city: o.city || addr[1] || '-', bill_to_address_country: (o.country || 'LB').toUpperCase(), bill_to_address_postal_code: o.postal || '',
    override_custom_receipt_page: `${u.origin}/api/pay/return?lang=${lang}&back=${back}`, override_custom_cancel_page: `${u.origin}/api/pay/return?cancel=1&lang=${lang}&back=${back}`,
    merchant_defined_data1: back, merchant_defined_data2: o.source || 'website',
    unsigned_field_names: '',
  };
  f.signed_field_names = Object.keys(f).concat('signed_field_names').join(',');
  f.signature = await sign(f, env.CYBS_SECRET_KEY);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const inputs = Object.entries(f).map(([k, v]) => `<input type="hidden" name="${k}" value="${esc(v)}">`).join('');
  const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Qasr Al Halaweyat · ${lang === 'ar' ? 'الدفع' : 'Payment'}</title><style>body{font-family:system-ui;background:#FBF7F0;color:#1F2A6B;display:grid;place-items:center;height:100vh;margin:0}p{text-align:center}</style></head><body><form id="f" method="post" action="${endpoint(env)}">${inputs}<p>${lang === 'ar' ? 'جارٍ تحويلك إلى صفحة الدفع الآمنة…' : 'Taking you to the secure payment page…'}<br><br><button type="submit">${lang === 'ar' ? 'متابعة' : 'Continue'}</button></p></form><script>document.getElementById('f').submit()</script></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
