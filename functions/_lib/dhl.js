// DHL Express — MyDHL API (REST). Off until the keys are set in Cloudflare Pages:
//   DHL_API_KEY, DHL_API_SECRET (secret), optional DHL_ENV=prod (default test), DHL_ACCOUNT (default 467108567)
// Docs: https://developer.dhl.com/api-reference/dhl-express-mydhl-api
import CAT from './catalog.js';
const clean = s => String(s || '').replace(/[^\x21-\x7e]/g, '');
export const dhlCreds = env => ({
  key: clean(env.DHL_API_KEY), secret: clean(env.DHL_API_SECRET),
  account: clean(env.DHL_ACCOUNT) || '467108567',
  prod: String(env.DHL_ENV || '').toLowerCase() === 'prod',
});
export const dhlConfigured = env => { const c = dhlCreds(env); return !!(c.key && c.secret); };
const base = c => c.prod ? 'https://express.api.dhl.com/mydhlapi' : 'https://express.api.dhl.com/mydhlapi/test';

// The shop (shipper) — from the commercial register / MyDHL+ account
export const SHIPPER = {
  postalAddress: { cityName: 'Beirut', countryCode: 'LB', addressLine1: 'Fawaz Building, Ground Floor', addressLine2: 'Algeria Street, Al Malla', postalCode: '' },
  contactInformation: { companyName: 'Qasr Al Halaweyat Al Arabiya', fullName: 'Mohamad El Masri', phone: '+9611745752', email: 'qasralhalaweyat@gmail.com' },
  // VAT number on the commercial invoice (customs abroad ask for it)
  registrationNumbers: [{ typeCode: 'VAT', number: '2113750-601', issuerCountryCode: 'LB' }],
};
export const HS_SWEETS = '190590';            // pastry, cakes, biscuits and other bakers' wares (baklawa, maamoul)

export async function dhlFetch(env, method, path, body) {
  const c = dhlCreds(env);
  const r = await fetch(base(c) + path, {
    method, headers: { Authorization: 'Basic ' + btoa(`${c.key}:${c.secret}`), Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}),
      'Message-Reference': crypto.randomUUID().replace(/-/g, '').slice(0, 32), 'Message-Reference-Date': new Date().toUTCString() },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text(); let json = null; try { json = JSON.parse(text); } catch {}
  return { ok: r.ok, status: r.status, json, text };
}
const errOf = r => (r.json && (r.json.detail || r.json.title || (r.json.additionalDetails || []).join('; '))) || r.text.slice(0, 200) || ('HTTP ' + r.status);

// Next working day (Mon–Sat; DHL Lebanon doesn't pick up on Sunday), as YYYY-MM-DD in Beirut time
export function shipDate(daysAhead = 1) {
  const d = new Date(Date.now() + 2 * 3600e3 + daysAhead * 86400e3);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

// Live rates → [{ code, name, price, currency, eta }] cheapest first
export async function dhlRates(env, { country, city, postal, weightKg }) {
  const w = Math.max(0.5, Math.ceil((+weightKg || 1) * 2) / 2);
  const box = boxFor(w);
  const q = new URLSearchParams({ accountNumber: dhlCreds(env).account, originCountryCode: 'LB', originCityName: 'Beirut',
    destinationCountryCode: String(country || '').toUpperCase(), destinationCityName: String(city || '').slice(0, 45),
    weight: String(w), length: String(box.l), width: String(box.w), height: String(box.h),
    plannedShippingDate: shipDate(1), isCustomsDeclarable: 'true', unitOfMeasurement: 'metric' });
  if (postal) q.set('destinationPostalCode', String(postal).slice(0, 12));
  const r = await dhlFetch(env, 'GET', '/rates?' + q.toString());
  if (!r.ok) throw new Error(errOf(r));
  const out = (r.json.products || []).map(p => {
    const tp = (p.totalPrice || []).find(x => x.currencyType === 'BILLC') || (p.totalPrice || [])[0] || {};
    return { code: p.productCode, name: p.productName, price: +tp.price, currency: tp.priceCurrency, eta: p.deliveryCapabilities && p.deliveryCapabilities.estimatedDeliveryDateAndTime };
  }).filter(p => p.price > 0).sort((a, b) => a.price - b.price);
  // DHL can list the same service twice (e.g. EU/UK/US with two content types) — keep the cheapest of each.
  const seen = {}; for (const p of out) if (!seen[p.code] || p.price < seen[p.code].price) seen[p.code] = p;
  return { weight: w, products: out.filter(p => seen[p.code] === p) };
}
// Standard carton sizes (cm) by weight — vacuum-sealed tins
export function boxFor(w) { return w <= 1 ? { l: 25, w: 20, h: 12 } : w <= 3 ? { l: 35, w: 25, h: 18 } : w <= 6 ? { l: 40, w: 30, h: 25 } : { l: 50, w: 40, h: 30 }; }

// Create the shipment (label + commercial invoice + optional pickup). order = orders row.
// opts (all optional, from the panel's ship dialog): weightKg, dims {l,w,h}, productCode, pickup (bool), pickupDate (YYYY-MM-DD),
// readyTime (HH:MM), declaredValue, description
export async function dhlShip(env, row, { pickup = true, productCode, weightKg, dims, pickupDate, readyTime, declaredValue, description } = {}) {
  const o = row.data || {}; const c = o.customer || {};
  const w = Math.max(0.5, Math.ceil((+weightKg || +o.weight || 1) * 2) / 2);
  const box = dims && +dims.l > 0 && +dims.w > 0 && +dims.h > 0 ? { l: Math.round(+dims.l), w: Math.round(+dims.w), h: Math.round(+dims.h) } : boxFor(w);
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(pickupDate || '')) ? pickupDate : shipDate(1);
  const ready = /^\d{2}:\d{2}$/.test(String(readyTime || '')) ? readyTime : '14:00';
  const items = (o.lines || []).map((l, i) => ({
    number: i + 1, description: (n => /lebanese sweets/i.test(n) ? n : 'Lebanese sweets - ' + n)(String(l.name || itemName(l.id) || 'pastry')).slice(0, 70),
    price: Math.max(0.01, +l.price || 0), quantity: { value: Math.max(1, +l.qty || 1), unitOfMeasurement: 'PCS' },
    commodityCodes: [{ typeCode: 'outbound', value: HS_SWEETS }], exportReasonType: 'permanent', manufacturerCountry: 'LB',
    weight: { netValue: Math.max(0.1, +(w / Math.max(1, (o.lines || []).length)).toFixed(2)), grossValue: Math.max(0.1, +(w / Math.max(1, (o.lines || []).length)).toFixed(2)) },
  }));
  const declared = +declaredValue > 0 ? +(+declaredValue).toFixed(2) : Math.max(1, +(items.reduce((a, it) => a + it.price * it.quantity.value, 0)).toFixed(2));
  if (declaredValue > 0 && items.length) { const sum = items.reduce((a, it) => a + it.price * it.quantity.value, 0) || 1; items.forEach(it => { it.price = Math.max(0.01, +(it.price * declared / sum).toFixed(2)); }); }
  const body = {
    plannedShippingDateAndTime: `${day}T${ready}:00 GMT+02:00`,
    pickup: { isRequested: !!pickup, closeTime: '18:00', location: 'reception' },
    productCode: productCode || o.dhlProduct || 'P',
    accounts: [{ typeCode: 'shipper', number: dhlCreds(env).account }],
    outputImageProperties: { encodingFormat: 'pdf', imageOptions: [{ typeCode: 'label', templateName: 'ECOM26_84_001' }, { typeCode: 'invoice', templateName: 'COMMERCIAL_INVOICE_P_10', isRequested: true }] },
    customerDetails: {
      shipperDetails: SHIPPER,
      receiverDetails: {
        postalAddress: { cityName: String(o.city || c.city || '').slice(0, 45), countryCode: String(o.country || '').toUpperCase(), postalCode: String(o.postal || '').slice(0, 12), ...addrLines(c.address || c.street || '') },
        contactInformation: { fullName: String(c.name || '').slice(0, 45), companyName: String(c.name || '').slice(0, 45), phone: String(c.phone || '').replace(/[^\d+]/g, '').slice(0, 25), email: c.email || undefined },
      },
    },
    content: {
      packages: [{ weight: w, dimensions: { length: box.l, width: box.w, height: box.h }, customerReferences: [{ value: row.id, typeCode: 'CU' }] }],
      isCustomsDeclarable: true, declaredValue: declared, declaredValueCurrency: 'USD', unitOfMeasurement: 'metric', incoterm: 'DAP',
      description: String(description || 'Lebanese sweets (baklawa / maamoul) — food, not perishable, vacuum sealed').slice(0, 70),
        exportDeclaration: { lineItems: items, invoice: { number: row.id, date: shipDate(0) }, exportReason: 'Sale' },
    },
    customerReferences: [{ value: row.id, typeCode: 'CU' }],
  };
  const r = await dhlFetch(env, 'POST', '/shipments', body);
  if (!r.ok) throw new Error(errOf(r));
  const j = r.json || {};
  const docs = (j.documents || []).map(d => ({ type: d.typeCode, format: d.imageFormat, content: d.content }));
  return { awb: j.shipmentTrackingNumber, pickup: j.dispatchConfirmationNumber || null, pickupDate: pickup ? day : null, weight: w, box, product: body.productCode, declared, trackingUrl: j.trackingUrl || null, docs };
}

// Book a courier pickup at the shop for shipments that already have labels (e.g. several in one go, or a new date).
export async function dhlPickup(env, { date, readyTime = '14:00', closeTime = '18:00', packages = [], productCode = 'P', remark } = {}) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? date : shipDate(1);
  const pk = (packages.length ? packages : [{ weight: 1 }]).map(p => { const w = Math.max(0.5, +p.weight || 1); const b = boxFor(w); return { weight: w, dimensions: { length: b.l, width: b.w, height: b.h } }; });
  const body = { plannedPickupDateAndTime: `${day}T${/^\d{2}:\d{2}$/.test(readyTime) ? readyTime : '14:00'}:00 GMT+02:00`, closeTime: /^\d{2}:\d{2}$/.test(closeTime) ? closeTime : '18:00', location: 'reception',
    remark: remark ? String(remark).slice(0, 80) : undefined,
    accounts: [{ typeCode: 'shipper', number: dhlCreds(env).account }], customerDetails: { shipperDetails: SHIPPER },
    shipmentDetails: [{ productCode, isCustomsDeclarable: true, unitOfMeasurement: 'metric', packages: pk }] };
  const r = await dhlFetch(env, 'POST', '/pickups', body);
  if (!r.ok) throw new Error(errOf(r));
  return { pickup: ((r.json || {}).dispatchConfirmationNumbers || [])[0] || null, date: day };
}
export async function dhlCancelPickup(env, id, by) {
  const q = new URLSearchParams({ requestorName: String(by || 'Qasr Al Halaweyat').slice(0, 45), reason: 'not required' });
  const r = await dhlFetch(env, 'DELETE', `/pickups/${encodeURIComponent(id)}?${q}`);
  if (!r.ok) throw new Error(errOf(r));
  return true;
}

function itemName(id) { const a = (CAT.items || []).find(x => String(x.id) === String(id)); if (a) return a.name; const b = ((CAT.shop || {}).products || []).find(x => x.handle === id); return b && b.name; }
// DHL allows 3 address lines of 45 characters — split on spaces/commas
function addrLines(s) { const words = String(s).replace(/\s+/g, ' ').trim().split(' '); const L = ['']; for (const w of words) { if ((L[L.length - 1] + ' ' + w).trim().length > 45) { if (L.length === 3) break; L.push(''); } L[L.length - 1] = (L[L.length - 1] + ' ' + w).trim(); }
  const o = { addressLine1: L[0] || '-' }; if (L[1]) o.addressLine2 = L[1]; if (L[2]) o.addressLine3 = L[2]; return o; }

export async function dhlTrack(env, awb) {
  const r = await dhlFetch(env, 'GET', `/shipments/${encodeURIComponent(awb)}/tracking?trackingView=all-checkpoints&levelOfDetail=all`);
  if (!r.ok) throw new Error(errOf(r));
  const s = ((r.json || {}).shipments || [])[0] || {};
  const ev = (s.events || []).map(e => ({ at: `${e.date || ''} ${e.time || ''}`.trim(), code: e.typeCode, text: e.description, place: e.serviceArea && e.serviceArea[0] && e.serviceArea[0].description }));
  // DHL answers status 'Success' when the call worked but the parcel has no scans yet (label made, not collected)
  const st = ev[0] && ev[0].text ? ev[0].text : (!s.status || /^success$/i.test(s.status) ? 'Label created — not scanned by DHL yet' : s.status);
  return { status: st, events: ev };
}

export const trackLink = awb => `https://www.dhl.com/lb-en/home/tracking/tracking-express.html?submit=1&tracking-id=${encodeURIComponent(awb)}`;

// Signed shipping quotes: the checkout sends back the quote; the server re-checks the signature (can't be edited).
const sigKey = env => clean(env.SUPABASE_SERVICE_KEY) + '|dhl-quote';
async function hmac(env, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(sigKey(env)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg)))].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}
const qmsg = q => [q.country, q.weight, q.price, q.code, q.exp, q.city || ''].join('|');
export const cityKey = c => String(c || '').trim().toLowerCase().replace(/\s+/g, ' ');
export async function signQuote(env, q) { return { ...q, sig: await hmac(env, qmsg(q)) }; }
export async function quoteValid(env, q, { country, weight, city }) {
  if (!q || !q.sig || !(q.exp > Date.now())) return false;
  if (String(q.country) !== String(country)) return false;
  if (!q.city || cityKey(q.city) !== cityKey(city)) return false;                       // a quote is for one city only
  if (!(+q.weight >= Math.max(0.5, Math.ceil((+weight || 1) * 2) / 2))) return false;   // quote must cover the cart weight
  return q.sig === await hmac(env, qmsg(q));
}

// Customer shipping price = DHL's price + owner's markup % + handling per order + optional extra for the country (exact cents, rounded up).
export const sellPrice = (dhl, s, extra) => Math.ceil((+dhl * (1 + (+s.dhlMarkupPct || 0) / 100) + (+s.dhlHandling || 0) + Math.max(0, +extra || 0)) * 100 - 1e-6) / 100;
