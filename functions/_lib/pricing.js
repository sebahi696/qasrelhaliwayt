// Server-side price check for orders. The customer's phone calculates the total; before charging a card we
// recalculate the LOWEST total this order could legitimately have, from the real menu (app/data.js → catalog.js)
// plus the panel's live edits (config table). If the stored total is below that, the card is not charged.
import CAT from './catalog.js';
import { svcHeaders } from './cybs.js';
import { quoteValid, dhlConfigured, dhlRates, sellPrice } from './dhl.js';

const sbUrl = env => env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co';
const r2 = n => Math.round((+n || 0) * 100) / 100;
const kmBetween = (a, b) => { const R = 6371, rad = x => x * Math.PI / 180; const dLa = rad(b.lat - a.lat), dLo = rad(b.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };

// Admin-editable international rules (panel → International): minimum order and free-shipping threshold
const pickIntl = c => { const o = {}; if (c && c.minOrderUsd != null && isFinite(+c.minOrderUsd)) o.minOrderUsd = +c.minOrderUsd; if (c && c.freeOver != null && isFinite(+c.freeOver)) o.freeOver = +c.freeOver; if (c && c.freeOff) o.freeOver = Infinity; return o; };
export async function liveCatalog(env) {
  const r = await fetch(`${sbUrl(env)}/rest/v1/config?select=kind,key,data`, { headers: svcHeaders(env) });
  if (!r.ok) throw new Error('config ' + r.status);
  const m = { menu: {}, branch: {}, intl: {}, settings: {}, promo: {}, reward: {}, category: {} };
  (await r.json()).forEach(x => { if (m[x.kind]) m[x.kind][x.key] = x.data; });
  const items = new Map();
  CAT.items.forEach(it => items.set(String(it.id), { ...it, ...(m.menu[it.id] || {}) }));
  Object.entries(m.menu).forEach(([k, v]) => { if (v && v.name && v.cat && !items.has(String(k))) items.set(String(k), { id: +k, price: 0, weightKg: 0.5, available: true, addons: [], ...v }); });
  return {
    items,
    branches: CAT.branches.map(b => ({ ...b, ...(m.branch[b.id] || {}) })),
    intl: { ...CAT.intl, ...pickIntl(m.intl._cfg), countries: CAT.intl.countries.map(c => ({ ...c, ...(m.intl[c.code] || {}) })) },
    categories: new Map((CAT.categories || []).map(c => [c.id, { ...c, ...(m.category[c.id] || {}) }]).concat(Object.entries(m.category).filter(([k]) => !(CAT.categories || []).some(c => c.id === k)).map(([k, v]) => [k, { id: k, intl: false, ...v }]))),
    // built-in promos/rewards + edits + ones created in the panel (same rules as the app's mergeList), minus deleted
    promos: CAT.promos.map(p => ({ ...p, ...(m.promo[p.code] || {}) })).concat(Object.entries(m.promo).filter(([k, v]) => v && v.type && v.value != null && !CAT.promos.some(p => p.code === k)).map(([k, v]) => ({ code: k, ...v }))).filter(p => !p.deleted),
    rewards: CAT.rewards.map(x => ({ ...x, ...(m.reward[x.id] || {}) })).concat(Object.entries(m.reward).filter(([k, v]) => v && v.name && v.points != null && !CAT.rewards.some(x => x.id === k)).map(([k, v]) => ({ id: k, ...v }))).filter(x => !x.deleted),
    settings: { ...CAT.settings, ...(m.settings.global || {}) },
  };
}

// Same rule as linePrice() in the app. Unknown choices are reported; without a selection we use the base price.
function unitPrice(it, sel, issues) {
  let p = +it.price || 0, add = 0;
  (it.addons || []).forEach(g => { if (+g.min >= 1 && !(sel && (sel[g.id] || []).length)) issues.push(`missing required option ${g.id} on item ${it.id}`); (sel && sel[g.id] || []).forEach(cid => { const c = (g.choices || []).find(x => x.id === cid);
    if (!c) { issues.push(`unknown option ${g.id}:${cid} on item ${it.id}`); return; } if (c.mult) p *= c.mult; else add += +c.price || 0; }); });
  return p + add;
}
// Abroad: sold by the kilo in a standard box — no ½ kg size, no gift tin. Per-½-kg prices become per-kg; intlPrice is already per kg.
// Must match intlShape in app/data.js.
function intlShape(it) { const own = it.intlPrice != null && it.intlPrice !== '' && isFinite(+it.intlPrice); let price = own ? +it.intlPrice : +it.price, weightKg = +it.weightKg || 0.5;
  let addons = (it.addons || []).filter(g => g.id !== 'pack'); const sz = addons.find(g => g.id === 'size'); const kg = sz && (sz.choices || []).find(c => c.id === 'kg1' || c.id === 'kg');
  if (kg) { const m = +kg.mult || 1; if (!own && it.unit !== 'kg') price = Math.round(price * m * 100) / 100; weightKg = Math.round(weightKg * m * 100) / 100;   /* a price already marked “per kg” is kept */ addons = addons.filter(g => g.id !== 'size'); }
  return { ...it, price, weightKg, addons }; }
function lineWeight(it, sel) { let w = it.weightKg || 0.5; const g = (it.addons || []).find(x => x.id === 'size'); const c = g && g.choices.find(x => x.id === (((sel && sel.size) || [])[0])); if (c && c.mult) w *= c.mult; return w; }

// Rewards an order claims ({ rewards: ['r1', 'r2'] }) → the live reward definitions (unknown ids dropped).
export function rewardsUsed(o, C) { return (Array.isArray(o.rewards) ? o.rewards : []).slice(0, 10).map(id => C.rewards.find(r => r.id === String(id) && r.active !== false)).filter(Boolean); }

export async function priceCheck(env, row) {
  // The old website checkout (Shopify-style product handles) is retired: every order — website or app — is checked
  // against the one live catalog the panel manages. Old-format orders fail here ("not on the menu").
  // Payment links (/api/pay/link) are made only by staff for a set amount — ids P1234567 can't be created through /api/order.
  if (/^P\d{7}$/.test(String(row.id || '')) && row.type === 'paylink' && row.data && row.data.paylink) { const t = Math.round(+row.total * 100) / 100; return { minTotal: t, sub: t, delivery: 0, maxDiscount: 0, issues: [], ok: t >= 0.5 }; }
  const o = row.data || {}; const C = await liveCatalog(env); const S = C.settings; const issues = [];
  let sub = 0, weight = 0;
  const used = rewardsUsed(o, C); const freeItems = used.filter(r => r.itemId != null).map(r => String(r.itemId));
  for (const l of o.lines || []) {
    const raw = C.items.get(String(l.id)); const qty = Math.floor(+l.qty);
    if (!raw || raw.deleted) { issues.push(`item ${l.id} is not on the menu`); continue; }
    // Two menus: abroad uses the international price (intlPrice, if set) and its own availability (intlOff);
    // Lebanon uses the normal price, `available`, and lbOff (an item sold abroad only).
    const intl = o.type === 'intl';
    const it = intl ? intlShape(raw) : raw;
    if (intl ? raw.intlOff : (raw.available === false || raw.lbOff)) { issues.push(`item ${l.id} is ${intl || !raw.lbOff ? 'sold out' : 'not sold in Lebanon'}`); continue; }
    if (!(qty >= 1 && qty <= 200)) { issues.push(`bad quantity for item ${l.id}`); continue; }
    if (o.type === 'intl') { const cg = C.categories && C.categories.get(it.cat); if (it.noIntl || (cg && !cg.intl) || (cg && cg.hidden)) { issues.push(`item ${l.id} does not ship abroad`); continue; } }
    weight += lineWeight(it, l.sel) * qty;
    // A free line is a loyalty reward only if the order names a matching reward (points are charged by /api/order).
    if (+l.price === 0 && S.loyaltyOn) { const i = freeItems.indexOf(String(l.id)); if (i >= 0) { freeItems.splice(i, 1); continue; } }
    sub += unitPrice(it, l.sel, issues) * qty;
  }
  let del = 0, ship = 0, maxDisc = 0;
  if (o.type === 'intl') {
    const c = C.intl.countries.find(x => x.code === o.country);
    if (!c) issues.push('unknown country'); else if (c.enabled === false) issues.push('we do not ship to this country right now'); else {
      if (sub < (+C.intl.minOrderUsd || 0)) issues.push(`minimum international order is $${C.intl.minOrderUsd}`);
      const live = await quoteValid(env, o.shipQuote, { country: o.country, weight, city: o.city });   // signed live DHL price for this city
      if (sub >= C.intl.freeOver) ship = 0;
      else if (live) ship = +o.shipQuote.price;
      else {
        // No valid quote came with the order: ask DHL now for this exact address and weight. Shipping is always DHL's live price.
        let dhlShip = null;
        if (o.city && dhlConfigured(env)) { try { const r = await dhlRates(env, { country: o.country, city: o.city, postal: o.postal, weightKg: weight }); const p = r.products.find(x => x.code === 'P') || r.products[0]; if (p && (!p.currency || p.currency === 'USD')) dhlShip = sellPrice(p.price, S, c.extra); } catch (e) {} }
        if (dhlShip != null) ship = dhlShip;
        else issues.push('the DHL shipping price is not available right now — please re-enter the city and try again');
      }
    }
  } else if (o.type === 'delivery') {
    const b = C.branches.find(x => x.id === row.branch || x.id === o.branch); const g = o.customer && o.customer.geo;
    const freeDel = S.loyaltyOn && +o.delivery === 0 && used.some(r => r.type === 'delivery');
    if (!b) issues.push('unknown branch');
    else if (!freeDel) {
      const tiers = (b.feeTiers || []).filter(x => x && +x.upTo > 0).sort((x, y) => x.upTo - y.upTo);
      if (tiers.length) {
        if (!g || !isFinite(+g.lat)) issues.push('delivery address has no map location');
        else { const km = kmBetween({ lat: +b.lat, lng: +b.lng }, { lat: +g.lat, lng: +g.lng }); const t = tiers.find(x => km <= +x.upTo);
          if (!t) issues.push(`address is ${km.toFixed(1)} km away — outside the delivery area`); else del = +t.fee; }
      } else {                                           // zone pricing: the cheapest fee this branch charges anywhere
        const fees = [b.deliveryFee, b.outerFee, ...Object.values(b.zoneFees || {})].map(Number).filter(x => isFinite(x) && x >= 0);
        del = fees.length ? Math.min(...fees) : 0;
      }
    }
    if (S.dealsOn) maxDisc += sub * 0.10;
  }
  if (o.promo && S.dealsOn) { const p = C.promos.find(x => x.code === o.promo && x.active);
    if (p && sub >= (+p.minOrder || 0)) maxDisc += p.type === 'percent' ? sub * p.value / 100 : +p.value; }
  const minTotal = r2(Math.max(0, sub + del + ship - maxDisc));
  return { minTotal, sub: r2(sub), delivery: r2(del + ship), maxDiscount: r2(maxDisc), issues, ok: !issues.length && +row.total >= minTotal - 0.05 };
}
