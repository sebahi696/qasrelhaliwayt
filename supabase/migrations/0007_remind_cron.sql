-- Every 30 s: ask the site to re-push staff devices while any order is still unaccepted (keeps phones alerting with the app closed)
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule(jobid) from cron.job where jobname = 'qasr-remind';
select cron.schedule('qasr-remind', '30 seconds', $$ select net.http_post(url := 'https://qasralhalaweyat.com/api/remind?k=REMIND_KEY', body := '{}'::jsonb) $$);
