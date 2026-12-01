-- 0008 · Security hardening (audit 1 Dec 2026)
-- 1) Customers: anon/authenticated could UPDATE every row (policy using(true)) — e.g. overwrite all 170 records in one request.
--    Replace direct insert/update with a narrow RPC that upserts ONE customer by phone and never touches points.
drop policy if exists "public update customer" on public.customers;
drop policy if exists "auth update customer"   on public.customers;
drop policy if exists "public upsert customer" on public.customers;
drop policy if exists "auth upsert customer"   on public.customers;

create or replace function public.upsert_customer(c jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v_phone text := left(trim(coalesce(c->>'phone','')), 40);
begin
  if length(regexp_replace(v_phone, '\D', '', 'g')) < 6 then return; end if;
  insert into public.customers (phone, name, email, source, points, data)
  values (v_phone, left(nullif(trim(c->>'name'),''), 120), left(nullif(lower(trim(c->>'email')),''), 200),
          left(coalesce(c->>'source','app'), 30), 0, (c - 'points'))
  on conflict (phone) do update set
    name   = coalesce(excluded.name,  public.customers.name),
    email  = coalesce(excluded.email, public.customers.email),
    data   = coalesce(public.customers.data, '{}'::jsonb) || excluded.data;   -- points are kept server-side
end $$;
revoke all on function public.upsert_customer(jsonb) from public;
grant execute on function public.upsert_customer(jsonb) to anon, authenticated;

-- 2) my_orders(ids[]): accepted unlimited arrays (2000 ids in 0.6 s) → cap at 50 ids per call to stop bulk guessing.
create or replace function public.my_orders(ids text[])
returns setof public.orders language sql security definer stable set search_path = public as $$
  select * from public.orders where id = any(ids[1:50]) order by ts desc;
$$;
grant execute on function public.my_orders(text[]) to anon, authenticated;

-- 3) Remove the audit/ring/card test orders created by Claude.
delete from public.orders where id in ('QTESTRING4','QTESTRING5','QPAYTEST1') or data->>'notes' like 'AUDIT TEST%';
