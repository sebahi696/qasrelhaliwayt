// GET /api/pay/start?order=Q1234567&lang=en&back=site|app
// Payment page: creates a Unified Checkout session for the order (amount from the DB), renders areeba/Cybersource's
// embedded card form, sends the signed result to /api/pay/confirm, then returns the customer to the app or the site.
import { configured, sbGetOrder } from '../../_lib/cybs.js';

// After paying: the app shows its own result screen; a payment link shows the small result page below.
// Website orders return to the website checkout page, which shows the result.
function dest(origin, { back, lang, status, id }) {
  if (back === 'link') return `${origin}/api/pay/start?order=${encodeURIComponent(id || '')}&lang=${lang}&back=link&done=${status}`;
  return `${origin}/${lang === 'ar' ? 'ar' : 'en'}/checkout/?pay=${status}&order=${encodeURIComponent(id || '')}`;
}
function donePage(lang, id, row, status) {
  const ar = lang === 'ar'; const T = (en, a) => ar ? a : en; const paid = !!(row.data || {}).paid; const ok = paid || status === 'ok';
  const total = (Math.round(+row.total * 100) / 100).toFixed(2); const note = String(((row.data || {}).paylink || {}).note || '').replace(/[&<>"]/g, '');
  return new Response(`<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Qasr Al Halaweyat</title><style>body{margin:0;font-family:system-ui,sans-serif;background:#FBF6EC;color:#2A1116;display:grid;place-items:center;min-height:100vh;padding:20px;box-sizing:border-box}.c{background:#fff;border:1px solid #EFE4D4;border-radius:18px;padding:28px 22px;max-width:380px;width:100%;text-align:center}.i{font-size:46px}.a{font-size:28px;font-weight:800;margin:6px 0}.m{color:#7A6A6E;font-size:14px;line-height:1.5}a{display:block;margin-top:16px;color:#4D1821;font-weight:700}</style></head><body><div class="c"><div class="i">${ok ? '✅' : status === 'cancel' ? '↩️' : '⚠️'}</div><h1 style="font-size:20px;margin:8px 0">${ok ? T('Payment received — thank you!', 'تم استلام الدفعة — شكراً!') : status === 'cancel' ? T('Payment cancelled', 'تم إلغاء الدفع') : T('Payment was not completed', 'لم تكتمل عملية الدفع')}</h1><div class="a">$${total}</div><div class="m">${note ? note + ' · ' : ''}${T('Reference', 'المرجع')} #${id}</div>${ok ? '' : `<a href="/api/pay/start?order=${id}&lang=${lang}&back=link">${T('Try again', 'حاول مرة أخرى')}</a>`}<a href="/">qasralhalaweyat.com</a></div></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url); const id = (u.searchParams.get('order') || '').trim(); const lang = u.searchParams.get('lang') === 'ar' ? 'ar' : 'en'; const back = ['app', 'link'].includes(u.searchParams.get('back')) ? u.searchParams.get('back') : 'site'; const done = u.searchParams.get('done');
  if (!configured(env) || !env.SUPABASE_SERVICE_KEY) return new Response('Online payment is not enabled yet.', { status: 503 });
  if (!/^[A-Z0-9]{4,16}$/.test(id)) return new Response('Bad order id', { status: 400 });
  const row = await sbGetOrder(env, id); if (!row) return new Response('Order not found', { status: 404 });
  if (back === 'link' && (done || (row.data || {}).paid || row.status === 'cancelled')) return donePage(lang, id, row, (row.data || {}).paid ? 'ok' : row.status === 'cancelled' ? 'cancel' : done);
  const o = row.data || {}; if (row.status === 'cancelled') return Response.redirect(dest(u.origin, { back, lang, status: 'cancel', id }), 302);
  if (o.paid) return Response.redirect(dest(u.origin, { back, lang, status: 'ok', id }), 302);
  const ar = lang === 'ar'; const T = (en, a) => ar ? a : en; const total = (Math.round(+row.total * 100) / 100).toFixed(2);
  const lines = (o.lines || []).reduce((n, l) => n + (+l.qty || 0), 0);
  const sub = o.paylink ? String(o.paylink.note || '').replace(/[&<>"]/g, '').slice(0, 80) : `${lines} ${T('items', 'أصناف')}`;
  const html = `<!doctype html><html lang="${lang}" dir="${ar ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Qasr Al Halaweyat · ${T('Secure payment', 'دفع آمن')}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Manrope:wght@500;700;800&family=El+Messiri:wght@600;700&display=swap">
<style>
:root{--bg:#4D1821;--bg2:#331016;--gold:#B08C2E;--gold2:#F3DC9A;--ivory:#FBF6EC;--line:#EFE4D4;--ink:#2A1116;--muted:#7A6A6E;--ok:#2E9E5B;--danger:#B3261E}
*{box-sizing:border-box}html,body{margin:0;background:var(--ivory);color:var(--ink);font-family:Manrope,system-ui,sans-serif;font-size:14px;min-height:100%}
[dir=rtl] body{font-family:'El Messiri',Manrope,sans-serif}
.top{background-color:var(--bg);background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'><path d='M32 6l6 14 14 6-14 6-6 14-6-14-14-6 14-6z' fill='none' stroke='%23B08C2E' stroke-opacity='.45'/><path d='M32 17l3.5 8.5L44 29l-8.5 3.5L32 41l-3.5-8.5L20 29l8.5-3.5z' fill='%23CA97A0' fill-opacity='.22'/></svg>");color:#fff;padding:calc(18px + env(safe-area-inset-top,0px)) 20px 26px;border-radius:0 0 26px 26px;text-align:center}
.top img{width:56px;display:block;margin:0 auto 6px}.top .b{font-weight:600;font-size:13px}.top .b b{font-weight:800}
.top h1{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;font-size:28px;margin:12px 0 2px}[dir=rtl] .top h1{font-family:'El Messiri',sans-serif;font-size:24px}
.top .amt{font-size:30px;font-weight:800;color:var(--gold2);margin-top:4px}.top .s{font-size:12px;opacity:.85}
.wrap{max-width:480px;margin:0 auto;padding:16px 16px calc(24px + env(safe-area-inset-bottom,0px))}
.card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px;min-height:300px}
#sel{margin-bottom:8px}#pay iframe{width:100%!important;min-height:420px!important;border:0}
.note{display:flex;gap:8px;align-items:center;color:var(--muted);font-size:12px;margin-top:12px;justify-content:center}
.msg{padding:14px;border-radius:14px;text-align:center;font-weight:700;margin-top:12px;display:none}.msg.err{display:block;background:#FBE9E7;color:var(--danger)}.msg.ok{display:block;background:#E6F4EB;color:#1E6B3D}.msg.wait{display:block;background:#F6EBCF;color:#7E6220}
.btn{display:block;width:100%;height:50px;border-radius:16px;border:1.5px solid #E3D3BF;background:#fff;color:var(--ink);font:inherit;font-weight:800;margin-top:10px;cursor:pointer}.btn.p{background:var(--bg);color:#fff;border-color:var(--bg)}
.spin{width:28px;height:28px;border:3px solid var(--line);border-top-color:var(--gold);border-radius:50%;animation:r 1s linear infinite;margin:70px auto}@keyframes r{to{transform:rotate(360deg)}}
</style></head><body>
<div class="top"><img src="/app/img/mark_white.webp" alt=""><div class="b">qasr<b>alhalaweyat</b></div><h1>${T('Secure payment', 'دفع آمن')}</h1><div class="amt">$${total}</div><div class="s">${T('Order', 'طلب')} #${id}${sub ? ' · ' + sub : ''}</div></div>
<div class="wrap">
  <div class="card"><div id="sel"></div><div id="pay"><div class="spin" id="spin"></div></div></div>
  <div class="msg" id="msg"></div>
  <button class="btn" id="retry" style="display:none">${T('Try again', 'حاول مرة أخرى')}</button>
  <button class="btn" id="cancel">${T('Cancel and go back', 'إلغاء والعودة')}</button>
  <div class="note">🔒 ${T('Card details are entered on areeba / Cybersource — we never see them.', 'تُدخل بيانات البطاقة على areeba / Cybersource — نحن لا نراها أبداً.')}</div>
</div>
<script>
const ORDER=${JSON.stringify(id)}, BACK=${JSON.stringify(back)}, LANG=${JSON.stringify(lang)};
const msg=document.getElementById('msg'), spin=document.getElementById('spin'), retry=document.getElementById('retry');
const DEST=s=>BACK==='link'?location.origin+'/api/pay/start?order='+ORDER+'&lang='+LANG+'&back=link&done='+s:location.origin+'/'+(LANG==='ar'?'ar':'en')+'/checkout/?pay='+s+'&order='+ORDER;
document.getElementById('cancel').onclick=()=>location.href=DEST('cancel');
function say(cls,t){ msg.className='msg '+cls; msg.textContent=t; }
function decode(jwt){ let p=jwt.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'); while(p.length%4) p+='='; return JSON.parse(atob(p)); }
async function loadLib(jwt){ const d=decode(jwt); const ctx=d.ctx&&d.ctx[0]&&d.ctx[0].data||{}; if(!ctx.clientLibrary) throw new Error('clientLibrary missing'); await new Promise((res,rej)=>{ const s=document.createElement('script'); s.src=ctx.clientLibrary; s.crossOrigin='anonymous'; if(ctx.clientLibraryIntegrity) s.integrity=ctx.clientLibraryIntegrity; s.onload=res; s.onerror=()=>rej(new Error('SDK failed to load')); document.head.appendChild(s); }); if(!window.VAS||!window.VAS.UnifiedCheckout) throw new Error('VAS missing'); }
async function run(){
  retry.style.display='none'; say('',''); msg.style.display='none'; spin.style.display='block';
  try{
    const r=await fetch('/api/pay/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order:ORDER})}); const j=await r.json();
    if(j.paid){ location.href=DEST('ok'); return; } if(!r.ok||!j.jwt) throw new Error(j.error||('session '+r.status));
    await loadLib(j.jwt); spin.style.display='none';
    const client=await window.VAS.UnifiedCheckout(j.jwt); const checkout=await client.createCheckout({autoProcessing:true});
    const result=await checkout.mount({paymentSelection:'#sel',paymentScreen:'#pay'});
    say('wait',${JSON.stringify(T('Confirming your payment…', 'جارٍ تأكيد الدفعة…'))});
    const c=await fetch('/api/pay/confirm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({order:ORDER,jwt:result})}); const cj=await c.json();
    if(cj.ok){ say('ok',${JSON.stringify(T('Payment received — thank you!', 'تم استلام الدفعة — شكراً!'))}); setTimeout(()=>location.href=DEST('ok'),900); }
    else { say('err',${JSON.stringify(T('Payment was not approved.', 'لم تتم الموافقة على الدفعة.'))}+(cj.status?' ('+cj.status+')':'')+(cj.reason?' — '+cj.reason:'')); retry.style.display='block'; }
  }catch(e){ spin.style.display='none'; say('err',${JSON.stringify(T('Could not start the payment.', 'تعذّر بدء عملية الدفع.'))}+' '+(e.message||e)); retry.style.display='block'; }
}
retry.onclick=()=>{ document.getElementById('sel').innerHTML=''; document.getElementById('pay').innerHTML='<div class="spin" id="spin2"></div>'; location.reload(); };
run();
</script></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}
