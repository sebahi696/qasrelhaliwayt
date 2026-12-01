-- 0010 · Orders only through /api/order (bot check + validation); driver links need a secret token (1 Dec 2026)
-- 1) Customers no longer insert orders directly; the server function inserts with the service key. Staff inserts stay.
drop policy if exists "public place order"   on public.orders;
drop policy if exists "customer place order" on public.orders;

-- 2) Driver status changes need the order's private driver token (from the driver link the staff send).
drop function if exists public.driver_update(text, text);
create or replace function public.driver_update(oid text, new_status text, tok text)
returns void language plpgsql security definer set search_path = public as $$
declare ms bigint := (extract(epoch from now())*1000)::bigint;
begin
  if new_status not in ('onTheWay','delivered') then raise exception 'not allowed'; end if;
  if coalesce(length(tok), 0) < 12 then raise exception 'driver link token missing'; end if;
  update public.orders set status = new_status,
    data = data || jsonb_build_object('status', new_status,
      'history', coalesce(data->'history','[]'::jsonb) || jsonb_build_array(jsonb_build_object('s', new_status, 'by', 'driver', 'ts', ms)))
      || case when new_status = 'delivered' then jsonb_build_object('doneAt', ms) else '{}'::jsonb end
  where id = oid and data->>'driverToken' = tok and status not in ('delivered','cancelled');
  if not found then raise exception 'invalid driver link'; end if;
end $$;
revoke all on function public.driver_update(text, text, text) from public;
grant execute on function public.driver_update(text, text, text) to anon, authenticated;

-- 3) Public order lookup (customer tracking / driver page) never reveals the driver token or the price-check details.
create or replace function public.my_orders(ids text[])
returns setof public.orders language sql security definer stable set search_path = public as $$
  select id, status, branch, type, source, customer_phone, customer_name, total, ts,
         data - 'driverToken' - 'priceCheck', created_at, updated_at
  from public.orders where id = any(ids[1:50]) order by ts desc;
$$;
grant execute on function public.my_orders(text[]) to anon, authenticated;
