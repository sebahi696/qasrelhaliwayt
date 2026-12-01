// POST /api/pay/session {order} → { jwt } — creates a Unified Checkout session for the order. Amount always comes from the DB.
import { configured, createSession, sbGetOrder, json } from '../../_lib/cybs.js';
export async function onRequestPost({ request, env }) {
  if (!configured(env) || !env.SUPABASE_SERVICE_KEY) return json({ error: 'Online payment is not enabled yet.' }, 503);
  let b = {}; try { b = await request.json(); } catch {}
  const id = String(b.order || '').trim(); if (!/^[A-Z0-9]{4,16}$/.test(id)) return json({ error: 'Bad order id' }, 400);
  const row = await sbGetOrder(env, id); if (!row) return json({ error: 'Order not found' }, 404);
  const o = row.data || {}; if (row.status === 'cancelled') return json({ error: 'Order cancelled' }, 410);
  if (o.paid) return json({ paid: true });
  const c = o.customer || {};
  try {
    const jwt = await createSession(env, { amount: row.total, orderId: id, origin: new URL(request.url).origin, email: c.email || undefined, phone: String(c.phone || '').replace(/[^\d+]/g, '') || undefined });
    return json({ jwt, amount: +row.total });
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
}
