// POST /api/pay/session {order} → { jwt } — creates a Unified Checkout session for the order. Amount always comes from the DB,
// and is first checked against the real menu prices (functions/_lib/pricing.js) so a tampered total is never charged.
import { configured, createSession, sbGetOrder, sbPatchOrder, json } from '../../_lib/cybs.js';
import { priceCheck } from '../../_lib/pricing.js';
export async function onRequestPost({ request, env }) {
  if (!configured(env) || !env.SUPABASE_SERVICE_KEY) return json({ error: 'Online payment is not enabled yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const id = String(b.order || '').trim(); if (!/^[A-Z0-9]{4,16}$/.test(id)) return json({ error: 'Bad order id' }, 400);
  const row = await sbGetOrder(env, id); if (!row) return json({ error: 'Order not found' }, 404);
  const o = row.data || {}; if (row.status === 'cancelled') return json({ error: 'Order cancelled' }, 410);
  if (o.paid) return json({ paid: true });
  let pc; try { pc = await priceCheck(env, row); } catch (e) { return json({ error: 'Could not check prices right now. Please pay cash or try again.' }, 424); }
  if (!pc.ok) {
    await sbPatchOrder(env, id, { data: { ...o, priceCheck: { ...pc, charged: +row.total, at: Date.now() } } });
    return json({ error: 'priceMismatch', intl: o.type === 'intl', message: o.type === 'intl' ? 'The shipping price changed, so the card was not charged. Please place the order again to get the current DHL price, or contact us on WhatsApp.' : 'We could not confirm the prices of this order, so the card was not charged. You can pay cash on delivery, or contact us.', expected: pc.minTotal }, 409);
  }
  const c = o.customer || {};
  try {
    const jwt = await createSession(env, { amount: row.total, orderId: id, origin: new URL(request.url).origin, email: c.email || undefined, phone: String(c.phone || '').replace(/[^\d+]/g, '') || undefined });
    return json({ jwt, amount: +row.total });
  } catch (e) { return json({ error: String(e.message || e) }, 424); }
}
