// qasr-mailer — Cloudflare Worker with an Email Service binding (EMAIL). Called by the Pages Functions via a service binding.
// POST { kind: 'shop' | 'customer', to?, subject, text, html? }. Free tier: only verified destinations (the shop Gmail) are deliverable.
export default {
  async fetch(request, env) {
    if (request.method !== 'POST') return new Response('qasr-mailer ok');
    if (env.MAILER_KEY && request.headers.get('x-mailer-key') !== env.MAILER_KEY) return new Response('forbidden', { status: 403 });
    let m; try { m = await request.json(); } catch { return new Response('bad json', { status: 400 }); }
    const to = m.kind === 'customer' ? m.to : (env.MAIL_TO || 'qasralhalaweyat@gmail.com');
    if (!to || !m.subject) return new Response('missing to/subject', { status: 400 });
    try {
      const r = await env.EMAIL.send({ from: 'Qasr Al Halaweyat <orders@mail.qasralhalaweyat.com>', to, subject: String(m.subject).slice(0, 200), text: m.text || '', html: m.html || undefined, replyTo: m.replyTo || 'qasralhalaweyat@gmail.com' });
      return Response.json({ ok: true, id: r && r.messageId });
    } catch (e) { return Response.json({ ok: false, error: String(e && e.message || e) }, { status: 502 }); }
  },
};
