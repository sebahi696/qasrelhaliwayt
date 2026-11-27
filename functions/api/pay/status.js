import { configured } from '../../_lib/cybs.js';
export const onRequestGet = ({ env }) => new Response(JSON.stringify({ enabled: configured(env) && !!env.SUPABASE_SERVICE_KEY, env: env.CYBS_ENV === 'prod' ? 'prod' : 'test' }), { headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } });
