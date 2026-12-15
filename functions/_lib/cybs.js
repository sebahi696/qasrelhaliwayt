// areeba / Cybersource — Unified Checkout (per areeba.com/projects/cybersource/Unified-Checkout)
// Server-to-server calls use Cybersource HTTP-signature auth (merchant id + key id + base64 shared secret).
const clean = s => String(s || '').replace(/[^\x21-\x7e]/g, '');
export const svcHeaders = env => { const k = clean(env.SUPABASE_SERVICE_KEY); return k.startsWith('sb_') ? { apikey: k } : { apikey: k, Authorization: `Bearer ${k}` }; };

const sbUrl = env => env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co';
export const creds = env => ({
  merchantId: clean(env.CYBS_MERCHANT_ID || env.CYBS_PROFILE_ID),
  keyId: clean(env.CYBS_KEY_ID || env.CYBS_ACCESS_KEY),
  secret: clean(env.CYBS_SECRET_KEY),
  host: env.CYBS_ENV === 'prod' ? 'api.cybersource.com' : 'apitest.cybersource.com',
});
export const configured = env => { const c = creds(env); return !!(c.merchantId && c.keyId && c.secret); };

const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const b64ToBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function hmacB64(secretB64, data) {
  // Cybersource shared secrets are base64 — the HMAC key is the decoded bytes.
  let keyBytes; try { keyBytes = b64ToBytes(secretB64); } catch { keyBytes = new TextEncoder().encode(secretB64); }
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data)));
}

// Signed request to the Cybersource REST API. Returns { status, text, json }.
export async function cybsFetch(env, method, path, body) {
  const c = creds(env); const m = method.toUpperCase(); const date = new Date().toUTCString();
  const payload = body == null ? '' : (typeof body === 'string' ? body : JSON.stringify(body));
  const headers = { host: c.host, date, 'v-c-merchant-id': c.merchantId, 'Content-Type': 'application/json', Accept: 'application/json' };
  const lines = [`host: ${c.host}`, `date: ${date}`, `(request-target): ${m.toLowerCase()} ${path}`];
  let signed = 'host date (request-target)';
  if (m === 'POST' || m === 'PUT' || m === 'PATCH') {
    const digest = 'SHA-256=' + b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload)));
    headers.digest = digest; lines.push(`digest: ${digest}`); signed += ' digest';
  }
  lines.push(`v-c-merchant-id: ${c.merchantId}`); signed += ' v-c-merchant-id';
  const sig = await hmacB64(c.secret, lines.join('\n'));
  headers.signature = `keyid="${c.keyId}", algorithm="HmacSHA256", headers="${signed}", signature="${sig}"`;
  const r = await fetch(`https://${c.host}${path}`, { method: m, headers, body: m === 'GET' ? undefined : payload });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { status: r.status, ok: r.ok, text, json };
}

// Unified Checkout session (capture context). Returns the session JWT (plain text) or throws.
export async function createSession(env, { amount, currency = 'USD', orderId, origin, locale = 'en_US', email, phone, name }) {
  const body = {
    targetOrigins: [origin],
    country: 'LB', locale,
    // Live banks/processors need the full billing address and an email (sandbox accepted less).
    captureMandate: { billingType: 'FULL', requestEmail: true, requestPhone: false, requestShipping: false, showConfirmationStep: false, requestSaveCredentials: false },
    // Sale: authorise AND capture in one step, so the money is actually collected (not only held on the card).
    completeMandate: { type: 'CAPTURE' },
    data: {
      clientReferenceInformation: { code: orderId },
      orderInformation: { amountDetails: { totalAmount: (Math.round(+amount * 100) / 100).toFixed(2), currency } },
    },
  };
  const r = await cybsFetch(env, 'POST', '/uc/v1/sessions', body);
  if (!r.ok) throw new Error(`session ${r.status}: ${r.text.slice(0, 300)}`);
  const jwt = r.text.trim().replace(/^"|"$/g, '');
  if (jwt.split('.').length !== 3) throw new Error('session: unexpected response');
  return jwt;
}

// --- JWT helpers ---
const b64uToStr = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return atob(s); };
export const decodeJwt = jwt => { const [h, p] = jwt.split('.'); return { header: JSON.parse(b64uToStr(h)), payload: JSON.parse(b64uToStr(p)) }; };
const b64uToBytes = s => Uint8Array.from(b64uToStr(s), c => c.charCodeAt(0));

// Verify the result JWT returned by checkout.mount(): RS256 signed by Cybersource; public key fetched by kid.
export async function verifyResultJwt(env, jwt) {
  if (!jwt || jwt.split('.').length !== 3) throw new Error('bad jwt');
  const { header, payload } = decodeJwt(jwt);
  if (!header.kid) throw new Error('jwt without kid');
  const c = creds(env);
  const r = await fetch(`https://${c.host}/flex/v2/public-keys/${encodeURIComponent(header.kid)}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`public key ${r.status}`);
  const jwk = await r.json();
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const [h, p, s] = jwt.split('.');
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64uToBytes(s), new TextEncoder().encode(`${h}.${p}`));
  if (!ok) throw new Error('jwt signature invalid');
  if (payload.exp && payload.exp * 1000 < Date.now() - 60000) throw new Error('jwt expired');
  return payload;
}

// Supabase admin helpers (service key, server-side only)
export async function sbGetOrder(env, id) {
  const r = await fetch(`${sbUrl(env)}/rest/v1/orders?id=eq.${encodeURIComponent(id)}&select=*`, { headers: { ...svcHeaders(env) } });
  const rows = r.ok ? await r.json() : []; return rows[0] || null;
}
export async function sbPatchOrder(env, id, patch) {
  const r = await fetch(`${sbUrl(env)}/rest/v1/orders?id=eq.${encodeURIComponent(id)}`, { method: 'PATCH', headers: { ...svcHeaders(env), 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify(patch) });
  return r.ok;
}
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } });
