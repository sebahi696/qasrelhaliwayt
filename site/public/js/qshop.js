/* Qasr Al Halaweyat — website shopping: cart, item options, cart drawer.
   Data (menu, prices, options, branches, settings) = window.QASR from /app/data.js — the same live data the staff panel edits.
   Two separate carts: 'lb' (Lebanon: delivery / pickup) and 'ww' (Worldwide: DHL). Checkout lives at /<lang>/checkout/?s=lb|ww. */
(function () {
  'use strict';
  const B = document.body, lang = B.dataset.lang === 'ar' ? 'ar' : 'en', base = B.dataset.base || '';
  const AR = lang === 'ar';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const L = o => o && typeof o === 'object' ? (o[lang] || o.en || '') : (o || '');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = n => '$' + (Math.round((+n || 0) * 100) / 100).toFixed(2);
  const T = AR ? {
    add: 'أضف إلى السلة', added: 'أُضيف إلى السلة', cart: 'السلة', yourCart: 'سلتك', empty: 'سلتك فارغة.', emptyS: 'أضف بعض الحلويات لتبدأ.', subtotal: 'المجموع',
    checkout: 'إتمام الطلب', cont: 'متابعة التسوق', remove: 'إزالة', req: 'مطلوب', opt: 'اختياري', upTo: 'حتى', note: 'ملاحظة (اختياري)', notePh: 'مثلاً: بدون جوز',
    delLb: 'رسوم التوصيل تُحسب عند إتمام الطلب حسب موقعك', shipWw: 'سعر شحن DHL لمدينتك يظهر عند إتمام الطلب', min: 'الحد الأدنى للطلب', more: 'أضف', toReach: 'للوصول إلى الحد الأدنى',
    secure: 'دفع آمن · نقداً أو بالبطاقة', secureWw: 'دفع آمن بالبطاقة · فيزا · ماستركارد', lb: 'متجر لبنان', ww: 'إلى كل العالم', unavailable: 'غير متوفر حالياً', other: 'هذا الصنف من متجر آخر'
  } : {
    add: 'Add to cart', added: 'Added to cart', cart: 'Cart', yourCart: 'Your cart', empty: 'Your cart is empty.', emptyS: 'Add a few sweets to get started.', subtotal: 'Subtotal',
    checkout: 'Checkout', cont: 'Continue shopping', remove: 'Remove', req: 'required', opt: 'optional', upTo: 'up to', note: 'Note (optional)', notePh: 'e.g. no walnuts',
    delLb: 'Delivery fee is calculated at checkout from your location', shipWw: 'DHL shipping for your city is shown at checkout', min: 'Minimum order', more: 'Add', toReach: 'to reach the minimum',
    secure: 'Secure checkout · cash or card', secureWw: 'Secure card payment · Visa · Mastercard', lb: 'Lebanon store', ww: 'Worldwide', unavailable: 'Not available right now', other: 'This item is from the other store'
  };
  const UNIT = { kg: AR ? '/ كيلو' : '/ kg', half: AR ? '/ نص كيلو' : '/ ½ kg', plate: AR ? '/ صحن' : '/ plate', piece: AR ? '/ حبة' : '/ piece', tray: AR ? '/ صينية' : '/ tray', box: AR ? '/ علبة' : '/ box', cup: AR ? '/ كاسة' : '/ cup', pcs12: AR ? '/ ١٢ حبة' : '/ 12 pcs', pcs6: AR ? '/ ٦ حبات' : '/ 6 pcs' };
  const IC = {
    plus: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    shield: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 5 6v5.5c0 4.5 3 8 7 9.5 4-1.5 7-5 7-9.5V6l-7-2.5z"/><path d="m9 12 2.2 2.2L15.5 10"/></svg>',
    check: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>'
  };
  let D = null;
  const pageStore = () => { const s = document.documentElement.getAttribute('data-store'); return s === 'ww' ? 'ww' : 'lb'; };
  const mode = st => st === 'ww' ? 'intl' : 'lb';
  const items = st => { if (!D) return []; const cats = D.liveCategories(); return D.menuFor(mode(st)).filter(it => { const c = cats.find(x => x.id === it.cat); if (!c || c.hidden || it.hidden) return false; return st === 'ww' ? (!!c.intl && !it.noIntl) : !it.lbOff; }); };
  const itemOf = (id, st) => items(st).find(x => x.id === +id);
  const imgOf = it => { const s = (it && it.img) || ''; if (!s) return ''; if (/^(https?:|data:)/.test(s)) return s; const m = s.match(/item_(\d+)\.webp$/); return m ? `${base}/img/menu/item_${m[1]}.webp` : `${base}/app/${s.replace(/^\//, '')}`; };
  let WB = []; fetch(`${base}/js/whitebg.json`).then(r => r.ok ? r.json() : []).then(j => { WB = j || []; }).catch(() => {});
  const wbc = it => { const m = String((it && it.img) || '').match(/item_(\d+)/); return m && WB.includes(m[1]) ? 'wb' : ''; };
  const linePrice = (it, sel) => { let p = +it.price, add = 0; (it.addons || []).forEach(g => (sel[g.id] || []).forEach(cid => { const c = (g.choices || []).find(x => x.id === cid); if (!c) return; if (c.mult) p *= c.mult; else add += +c.price || 0; })); return Math.round((p + add) * 100) / 100; };
  const optsLabel = (it, sel) => (it.addons || []).flatMap(g => (sel[g.id] || []).map(cid => (g.choices || []).find(x => x.id === cid))).filter(c => c && !(c.price === 0 && !c.mult && ['sandwich', 'std'].includes(c.id))).map(c => L(c.name)).join(' · ');
  const lineWeight = (it, l) => { let w = +it.weightKg || 0.5; const sg = (it.addons || []).find(g => g.id === 'size'), sc = sg && sg.choices.find(c => c.id === ((l.sel || {}).size || [])[0]); if (sc && sc.mult) w *= sc.mult; return w * l.qty; };

  /* ---------- carts ---------- */
  const KEY = st => 'qasr_web_cart_' + st;
  function load(st) { try { const c = JSON.parse(localStorage.getItem(KEY(st)) || 'null'); if (c && Array.isArray(c.cart) && Date.now() - c.at < 3 * 864e5) return c; } catch (e) {} return { at: Date.now(), cart: [], promo: null }; }
  const CART = { lb: load('lb'), ww: load('ww') };
  function save(st) { CART[st].at = Date.now(); try { localStorage.setItem(KEY(st), JSON.stringify(CART[st])); } catch (e) {} changed(st); }
  function prune(st) { if (!D) return; const before = CART[st].cart.length; CART[st].cart = CART[st].cart.filter(l => { const it = itemOf(l.id, st); if (!it || it.available === false) return false; l.unit = linePrice(it, l.sel || {}); return (it.addons || []).every(g => !(+g.min >= 1) || ((l.sel || {})[g.id] || []).some(cid => g.choices.some(ch => ch.id === cid))); }); if (CART[st].cart.length !== before) save(st); }
  const count = st => CART[st].cart.reduce((a, l) => a + l.qty, 0);
  const sub = st => CART[st].cart.reduce((a, l) => a + l.unit * l.qty, 0);
  const qtyOf = (id, st) => CART[st].cart.filter(l => l.id === +id).reduce((a, l) => a + l.qty, 0);
  function addLine(st, it, sel, qty, note) { const unit = linePrice(it, sel); const same = CART[st].cart.find(l => l.id === it.id && JSON.stringify(l.sel || {}) === JSON.stringify(sel) && (l.note || '') === (note || '')); if (same) { same.qty += qty; same.unit = unit; } else CART[st].cart.push({ key: Date.now() + Math.floor(Math.random() * 1e3), id: it.id, qty, sel: { ...sel }, opts: optsLabel(it, sel), unit, note: note || '' }); save(st); toast(`${T.added} · ${qty} × ${L(it.name)}`); bump(); }
  function setQtyKey(st, key, q) { const l = CART[st].cart.find(x => String(x.key) === String(key)); if (!l) return; l.qty = q; if (q <= 0) CART[st].cart = CART[st].cart.filter(x => x !== l); save(st); }
  function setQtyItem(st, id, q) { const ls = CART[st].cart.filter(l => l.id === +id); if (!ls.length) return; const keep = ls[ls.length - 1]; const others = ls.filter(l => l !== keep).reduce((a, l) => a + l.qty, 0); keep.qty = q - others; if (keep.qty <= 0) CART[st].cart = CART[st].cart.filter(l => l !== keep); save(st); }
  const needsOptions = it => (it.addons || []).some(g => (g.choices || []).length > 1 || !(+g.min >= 1));
  function add(id, st) { st = st || pageStore(); const it = itemOf(id, st); if (!it) return; if (it.available === false) { toast(T.unavailable); return; } if (needsOptions(it)) { openOpt(id, st); return; } const sel = {}; (it.addons || []).forEach(g => { sel[g.id] = +g.min >= 1 ? [g.choices[0].id] : []; }); addLine(st, it, sel, 1, ''); }

  /* ---------- UI shell (injected once) ---------- */
  function shell() {
    if ($('#qsRoot')) return; const r = document.createElement('div'); r.id = 'qsRoot';
    r.innerHTML = `<div class="qs-bg" id="qsBg"></div>
<div class="qs-opt" id="qsOpt" role="dialog" aria-modal="true"><button class="qs-x" id="qsOptX" type="button" aria-label="Close">${IC.close}</button><div id="qsOptIn"></div></div>
<aside class="qs-cd" id="qsCd" aria-label="${esc(T.yourCart)}"><header><div><h3>${esc(T.yourCart)}</h3><small id="qsCdSt"></small></div><button class="qs-x" id="qsCdX" type="button" aria-label="Close">${IC.close}</button></header><div class="qs-cl" id="qsCl"></div>
<div class="qs-ft" id="qsFt"><div id="qsMin"></div><div class="qs-r"><span>${esc(T.subtotal)}</span><b id="qsSub"></b></div><div class="qs-r s" id="qsFee"></div><a class="btn p qs-go" id="qsGo" href="#">${esc(T.checkout)}<span id="qsGoT"></span></a><div class="qs-sec">${IC.shield}<span id="qsSec"></span></div><button class="qs-c" id="qsC" type="button">${esc(T.cont)}</button></div></aside>
<button class="qs-fc" id="qsFc" type="button" hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h14l-1.2 12.1a1 1 0 0 1-1 .9H7.2a1 1 0 0 1-1-.9L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></svg><b id="qsFcN">0</b><span id="qsFcT"></span></button>
<div class="qs-toast" id="qsToast"></div>`;
    document.body.appendChild(r);
    $('#qsBg').onclick = () => { closeOpt(); closeCart(); }; $('#qsOptX').onclick = closeOpt; $('#qsCdX').onclick = closeCart; $('#qsC').onclick = closeCart; $('#qsFc').onclick = () => openCart();
    document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeOpt(); closeCart(); } });
  }
  let tt; function toast(m) { const e = $('#qsToast'); if (!e) return; e.textContent = m; e.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('show'), 2000); }
  function bump() { $$('.hdr-cart, #qsFc, [data-qs-cart]').forEach(b => { b.classList.remove('qs-bump'); void b.offsetWidth; b.classList.add('qs-bump'); }); }

  /* ---------- item options / quick view ---------- */
  let OPT = null;
  function openOpt(id, st) { st = st || pageStore(); const it = itemOf(id, st); if (!it) return; OPT = { it, st, qty: 1, sel: {} }; (it.addons || []).forEach(g => { OPT.sel[g.id] = +g.min >= 1 ? [g.choices[0].id] : []; }); renderOpt(); $('#qsOpt').classList.add('on'); $('#qsBg').classList.add('on'); document.documentElement.classList.add('qs-lock'); }
  function closeOpt() { const o = $('#qsOpt'); if (!o || !o.classList.contains('on')) return; o.classList.remove('on'); if (!$('#qsCd').classList.contains('on')) { $('#qsBg').classList.remove('on'); document.documentElement.classList.remove('qs-lock'); } }
  function renderOpt() {
    const { it, st, qty, sel } = OPT; const im = imgOf(it); const unit = linePrice(it, sel); const other = AR ? it.name.en : it.name.ar; const cat = (D.liveCategories().find(c => c.id === it.cat) || {}).name;
    $('#qsOptIn').innerHTML = `<div class="qo-ph">${im ? `<img class="${wbc(it)}" src="${esc(im)}" alt="${esc(L(it.name))}">` : `<span class="qo-ph0"><img src="${base}/img/menu/mark.webp" alt=""><i>${esc(L(it.name))}</i></span>`}</div>
<div class="qo-tx"><div class="eyebrow">${esc(L(cat))} · ${esc(st === 'ww' ? T.ww : T.lb)}</div><h3>${esc(L(it.name))}</h3>${other && other !== L(it.name) ? `<div class="qo-o">${esc(other)}</div>` : ''}<div class="qo-p">${money(it.price)} <small>${esc(UNIT[it.unit] || '')}</small></div>${L(it.desc) ? `<p>${esc(L(it.desc))}</p>` : ''}
${(it.addons || []).map(g => `<fieldset class="qo-g"><legend>${esc(L(g.name))} <small>${+g.min >= 1 ? T.req : T.opt}${+g.max > 1 ? ` · ${T.upTo} ${g.max}` : ''}</small></legend>${(g.choices || []).map(c => { const on = (sel[g.id] || []).includes(c.id); const ex = c.mult ? `× ${c.mult}` : (+c.price ? '+ ' + money(c.price) : ''); return `<button type="button" class="qo-c ${on ? 'on' : ''}" data-g="${esc(g.id)}" data-c="${esc(c.id)}"><span class="qo-r ${+g.max > 1 ? 'sq' : ''}">${on ? IC.check : ''}</span><span class="grow">${esc(L(c.name))}</span><span class="qo-ex">${ex}</span></button>`; }).join('')}</fieldset>`).join('')}
<label class="qo-n"><span>${esc(T.note)}</span><input id="qoNote" maxlength="140" placeholder="${esc(T.notePh)}"></label>
<div class="qo-row"><div class="qo-q"><button type="button" id="qoM" aria-label="-">−</button><b id="qoQ">${qty}</b><button type="button" id="qoP" aria-label="+">+</button></div><button class="btn p qo-a" id="qoA" type="button" ${it.available === false ? 'disabled' : ''}>${esc(it.available === false ? T.unavailable : T.add)}<span>${money(unit * qty)}</span></button></div></div>`;
    $$('#qsOptIn .qo-c').forEach(b => b.onclick = () => { const g = (it.addons || []).find(x => x.id === b.dataset.g); const cur = sel[g.id] || []; const c = b.dataset.c; if (+g.max <= 1) sel[g.id] = (cur[0] === c && !(+g.min >= 1)) ? [] : [c]; else sel[g.id] = cur.includes(c) ? cur.filter(x => x !== c) : (cur.length < +g.max ? [...cur, c] : cur); const note = $('#qoNote').value; renderOpt(); $('#qoNote').value = note; });
    $('#qoM').onclick = () => { OPT.qty = Math.max(1, OPT.qty - 1); upd(); }; $('#qoP').onclick = () => { OPT.qty = Math.min(99, OPT.qty + 1); upd(); };
    const upd = () => { $('#qoQ').textContent = OPT.qty; $('#qoA span').textContent = money(linePrice(it, sel) * OPT.qty); };
    $('#qoA').onclick = () => { const bad = (it.addons || []).find(g => +g.min >= 1 && !(sel[g.id] || []).length); if (bad) { toast(L(bad.name)); return; } addLine(st, it, sel, OPT.qty, $('#qoNote').value.trim()); closeOpt(); };
  }

  /* ---------- cart drawer ---------- */
  let CUR = null;
  function openCart(st) { CUR = st || pageStore(); renderCart(); $('#qsCd').classList.add('on'); $('#qsBg').classList.add('on'); document.documentElement.classList.add('qs-lock'); }
  function closeCart() { const c = $('#qsCd'); if (!c || !c.classList.contains('on')) return; c.classList.remove('on'); $('#qsBg').classList.remove('on'); document.documentElement.classList.remove('qs-lock'); }
  function renderCart() {
    const st = CUR || pageStore(); prune(st); const C = CART[st]; const n = count(st), s = sub(st);
    $('#qsCdSt').textContent = st === 'ww' ? T.ww : T.lb;
    $('#qsCl').innerHTML = n ? C.cart.map(l => { const it = itemOf(l.id, st); if (!it) return ''; const im = imgOf(it); return `<div class="qs-l"><div class="im">${im ? `<img class="${wbc(it)}" src="${esc(im)}" alt="">` : ''}</div><div class="mid"><b>${esc(L(it.name))}</b><small>${l.opts ? esc(l.opts) + ' · ' : ''}${money(l.unit)}${it.unit && !l.opts && UNIT[it.unit] ? ' ' + esc(UNIT[it.unit]) : ''}</small>${l.note ? `<small class="nt">“${esc(l.note)}”</small>` : ''}<div class="qs-q"><button data-k="${l.key}" data-d="-1" aria-label="-">−</button><span>${l.qty}</span><button data-k="${l.key}" data-d="1" aria-label="+">+</button></div></div><div class="rt"><b>${money(l.unit * l.qty)}</b><button class="rm" data-rm="${l.key}">${esc(T.remove)}</button></div></div>`; }).join('') : `<div class="qs-e"><b>${esc(T.empty)}</b>${esc(T.emptyS)}</div>`;
    $$('#qsCl [data-k]').forEach(b => b.onclick = () => { const l = C.cart.find(x => String(x.key) === b.dataset.k); if (l) setQtyKey(st, l.key, l.qty + +b.dataset.d); });
    $$('#qsCl [data-rm]').forEach(b => b.onclick = () => setQtyKey(st, b.dataset.rm, 0));
    let ok = true;
    if (st === 'ww' && D) { const min = +D.intl.minOrderUsd || 0; ok = s >= min; $('#qsMin').innerHTML = n && !ok ? `<div class="qs-min">${esc(T.min)} <b>${money(min)}</b> · ${esc(T.more)} <b>${money(min - s)}</b> ${esc(T.toReach)}<div class="tr"><i style="width:${Math.min(100, s / min * 100)}%"></i></div></div>` : ''; }
    else $('#qsMin').innerHTML = '';
    $('#qsSub').textContent = money(s); $('#qsFee').textContent = st === 'ww' ? T.shipWw : T.delLb; $('#qsSec').textContent = st === 'ww' ? T.secureWw : T.secure;
    const go = $('#qsGo'); go.href = `${base}/${lang}/checkout/?s=${st}`; go.setAttribute('aria-disabled', String(!n || !ok)); $('#qsGoT').textContent = n ? money(s) : '';
    $('#qsFt').hidden = !n;
  }
  function changed(st) {
    const ps = pageStore(); const n = count(ps), s = sub(ps);
    $$('.hc-n').forEach(e => { e.textContent = n; e.hidden = !n; });
    const fc = $('#qsFc'); if (fc) { fc.hidden = !n || document.body.classList.contains('no-fc'); $('#qsFcN').textContent = n; $('#qsFcT').textContent = money(s); }
    if ($('#qsCd') && $('#qsCd').classList.contains('on')) renderCart();
    document.dispatchEvent(new CustomEvent('qs:change', { detail: { store: st } }));
  }

  /* ---------- wire the page ---------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-qs-add],[data-qs-open],[data-qs-cart],[data-qs-inc],[data-qs-dec],.hdr-cart'); if (!a) return;
    if (a.matches('.hdr-cart') || a.hasAttribute('data-qs-cart')) { e.preventDefault(); document.querySelectorAll('.mnav.open').forEach(n => n.classList.remove('open')); openCart(a.dataset.qsCart || pageStore()); return; }
    e.preventDefault(); e.stopPropagation(); const st = a.dataset.qsStore || pageStore();
    if (!D) { toast('…'); return; }
    if (a.hasAttribute('data-qs-add')) add(a.dataset.qsAdd, st);
    else if (a.hasAttribute('data-qs-open')) openOpt(a.dataset.qsOpen, st);
    else if (a.hasAttribute('data-qs-inc')) { const it = itemOf(a.dataset.qsInc, st); if (it && needsOptions(it)) openOpt(it.id, st); else setQtyItem(st, a.dataset.qsInc, qtyOf(a.dataset.qsInc, st) + 1); }
    else if (a.hasAttribute('data-qs-dec')) setQtyItem(st, a.dataset.qsDec, qtyOf(a.dataset.qsDec, st) - 1);
  }, true);
  addEventListener('storage', e => { if (e.key === KEY('lb') || e.key === KEY('ww')) { CART.lb = load('lb'); CART.ww = load('ww'); changed(pageStore()); } });

  function ready() { D = window.QASR || null; shell(); if (D) { prune('lb'); prune('ww'); } changed(pageStore());
    if (/[?&]cart=1/.test(location.search)) { history.replaceState(null, '', location.pathname + location.hash); setTimeout(() => openCart(), 250); }
    if (D && D.syncConfig) D.syncConfig().then(() => { prune('lb'); prune('ww'); changed(pageStore()); document.dispatchEvent(new CustomEvent('qs:data')); }).catch(() => {});
    document.dispatchEvent(new CustomEvent('qs:data'));
  }
  window.QS = { lang, base, L, esc, money, items, itemOf, imgOf, wbc, linePrice, optsLabel, lineWeight, CART, save, count, sub, qtyOf, add, openOpt, openCart, closeCart, setQtyKey, setQtyItem, needsOptions, toast, prune, get D() { return D; }, UNIT, KEY };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready); else ready();
})();
