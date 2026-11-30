export const svcHeaders = env => env.SUPABASE_SERVICE_KEY && env.SUPABASE_SERVICE_KEY.startsWith('sb_') ? { apikey: env.SUPABASE_SERVICE_KEY } : { apikey: env.SUPABASE_SERVICE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}` };
// Cybersource Secure Acceptance (Hosted Checkout) helpers — HMAC-SHA256 signing, per Cybersource SA spec.
export const endpoint = env => env.CYBS_ENV === 'prod' ? 'https://secureacceptance.cybersource.com/pay' : 'https://testsecureacceptance.cybersource.com/pay';
export const configured = env => !!(env.CYBS_ACCESS_KEY && env.CYBS_PROFILE_ID && env.CYBS_SECRET_KEY);

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}
const joined = (fields, names) => names.map(n => `${n}=${fields[n] ?? ''}`).join(',');

export async function sign(fields, secret) {
  const names = fields.signed_field_names.split(',');
  return hmac(secret, joined(fields, names));
}
export async function verify(params, secret) {
  if (!params.signed_field_names || !params.signature) return false;
  const expected = await hmac(secret, joined(params, params.signed_field_names.split(',')));
  return expected === params.signature;
}
export const utcNow = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'); // yyyy-MM-ddTHH:mm:ssZ

// Supabase admin helpers (service key, server-side only)
export async function sbGetOrder(env, id) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(id)}&select=*`, { headers: { ...svcHeaders(env) } });
  const rows = r.ok ? await r.json() : []; return rows[0] || null;
}
export async function sbPatchOrder(env, id, patch) {
  const r = await fetch(`${env.SUPABASE_URL}/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { ...svcHeaders(env), 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  return r.ok;
}
export async function parseForm(request) {
  const ct = request.headers.get('content-type') || '';
  if (ct.includes('application/json')) return await request.json();
  const fd = await request.formData(); const o = {}; for (const [k, v] of fd.entries()) o[k] = String(v); return o;
}
