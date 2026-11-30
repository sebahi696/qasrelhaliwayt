// Web Push to every staff device that enabled notifications (push_subs table). Needs SUPABASE_SERVICE_KEY + VAPID_PRIVATE_KEY.
import { buildPushPayload } from '@block65/webcrypto-web-push';
export async function pushStaff(env, msg, onlyEmail) {
  const url = env.SUPABASE_URL || 'https://vnsewuebdiewypirjqaf.supabase.co'; const key = String(env.SUPABASE_SERVICE_KEY || '').replace(/[^\x21-\x7e]/g, '');
  const pub = env.VAPID_PUBLIC_KEY || 'BNsPgttPqxIt1PbT7f9qB_7w7CSKEINYUcn_3xtBJpcVBFS1QhSNptiFare4AkokEAPPFXAeWBhnR_Mn6AEVu-Q';
  if (!key || !env.VAPID_PRIVATE_KEY) return { skipped: 'push not configured' };
  const h = key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };
  const r = await fetch(`${url}/rest/v1/push_subs?select=endpoint,sub${onlyEmail ? '&email=eq.' + encodeURIComponent(onlyEmail.toLowerCase()) : ''}`, { headers: h }); if (!r.ok) return { error: await r.text() };
  const subs = await r.json(); const vapid = { subject: env.VAPID_SUBJECT || 'mailto:qasralhalaweyat@gmail.com', publicKey: pub, privateKey: env.VAPID_PRIVATE_KEY };
  let sent = 0, gone = 0;
  await Promise.all(subs.map(async ({ endpoint, sub }) => {
    try {
      const payload = await buildPushPayload({ data: JSON.stringify(msg), options: { ttl: 3600, urgency: 'high' } }, sub, vapid);
      const res = await fetch(endpoint, payload);
      if (res.status === 404 || res.status === 410) { gone++; await fetch(`${url}/rest/v1/push_subs?endpoint=eq.${encodeURIComponent(endpoint)}`, { method: 'DELETE', headers: h }); }
      else if (res.ok) sent++;
    } catch (e) { /* one bad device must not block the rest */ }
  }));
  return { sent, gone, total: subs.length };
}
