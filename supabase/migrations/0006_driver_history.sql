-- driver link status changes also record who/when in data.history and doneAt
create or replace function public.driver_update(oid text, new_status text)
returns void language plpgsql security definer set search_path = public as $$
declare ms bigint := (extract(epoch from now())*1000)::bigint;
begin
  if new_status not in ('onTheWay','delivered') then raise exception 'not allowed'; end if;
  update public.orders set status = new_status,
    data = data || jsonb_build_object('status', new_status,
      'history', coalesce(data->'history','[]'::jsonb) || jsonb_build_array(jsonb_build_object('s', new_status, 'by', 'driver', 'ts', ms)))
      || case when new_status = 'delivered' then jsonb_build_object('doneAt', ms) else '{}'::jsonb end
  where id = oid;
end $$;
