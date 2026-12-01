// Order e-mails through the qasr-mailer Worker (service binding MAILER). Free tier: only the shop's verified address receives mail.
const money = n => '$' + (Math.round((+n || 0) * 100) / 100).toFixed(2);
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function orderEmail(o, kind) {
  const c = o.customer || {}; const intl = o.type === 'intl';
  const where = intl ? `DHL → ${o.country || ''}` : `${o.branch || ''} · ${o.type || ''}`;
  const lines = (o.lines || []).map(l => `${l.qty}× ${l.name || l.id}${l.opts ? ' (' + l.opts + ')' : ''} — ${money(l.price * l.qty)}`);
  const title = kind === 'paid' ? `PAID ✓ order #${o.id} · ${money(o.total)}` : `New ${intl ? 'international' : 'Lebanon'} order #${o.id} · ${money(o.total)}`;
  const text = [title, '', `Source: ${o.source || 'app'} · ${where}`, `Customer: ${c.name || ''} · ${c.phone || ''} · ${c.email || ''}`, c.address ? `Address: ${c.address}` : '', o.notes ? `Notes: ${o.notes}` : '', '', ...lines, '', `Subtotal ${money(o.subtotal)} · ${intl ? 'Shipping' : 'Delivery'} ${money(o.delivery)}${o.discount ? ' · Discount −' + money(o.discount) : ''}`, `TOTAL ${money(o.total)} · ${o.pay || ''}${o.paid ? ' · PAID ' + (o.payRef || '') : ''}`, '', `Open the staff panel: https://qasralhalaweyat.com/app/admin`].filter(x => x !== '').join('\n');
  const html = `<div style="font-family:system-ui,sans-serif;max-width:560px"><h2 style="margin:0 0 6px;color:#4D1821">${esc(title)}</h2><p style="margin:0 0 12px;color:#555">${esc(o.source || 'app')} · ${esc(where)}</p>
  <p><b>${esc(c.name)}</b> · <a href="https://wa.me/${esc(String(c.phone || '').replace(/\D/g, ''))}">${esc(c.phone)}</a>${c.email ? ' · ' + esc(c.email) : ''}${c.address ? '<br>' + esc(c.address) : ''}${o.notes ? '<br><i>“' + esc(o.notes) + '”</i>' : ''}</p>
  <table style="border-collapse:collapse;width:100%">${(o.lines || []).map(l => `<tr><td style="padding:4px 0;border-bottom:1px solid #eee">${l.qty}× ${esc(l.name || l.id)}${l.opts ? ' <span style="color:#777">· ' + esc(l.opts) + '</span>' : ''}</td><td style="text-align:right;border-bottom:1px solid #eee">${money(l.price * l.qty)}</td></tr>`).join('')}
  <tr><td style="padding-top:8px">Subtotal</td><td style="text-align:right">${money(o.subtotal)}</td></tr><tr><td>${intl ? 'Shipping' : 'Delivery'}</td><td style="text-align:right">${money(o.delivery)}</td></tr>${o.discount ? `<tr><td>Discount</td><td style="text-align:right">−${money(o.discount)}</td></tr>` : ''}<tr><td style="font-weight:700;font-size:18px">Total</td><td style="text-align:right;font-weight:700;font-size:18px">${money(o.total)}</td></tr></table>
  <p style="margin:14px 0 0">${esc(o.pay || '')} ${o.paid ? '<b style="color:#1b7f3b">PAID</b> ' + esc(o.payRef || '') : '<span style="color:#b45309">unpaid</span>'}</p>
  <p style="margin-top:18px"><a href="https://qasralhalaweyat.com/app/admin" style="background:#4D1821;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">Open staff panel</a></p></div>`;
  return { subject: title, text, html };
}
export async function sendMail(env, msg) {
  if (!env.MAILER) return { ok: false, error: 'no MAILER binding' };
  const r = await env.MAILER.fetch('https://mailer/', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-mailer-key': env.MAILER_KEY || '' }, body: JSON.stringify(msg) });
  return r.ok ? await r.json() : { ok: false, status: r.status };
}
