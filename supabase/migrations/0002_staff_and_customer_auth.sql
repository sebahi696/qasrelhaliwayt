-- Staff allow-list + customer Google sign-in. Before this, any authenticated user had staff rights.
create table if not exists public.staff (
  email      text primary key,
  name       text,
  role       text not null default 'staff',   -- owner | manager | staff
  created_at timestamptz not null default now()
);
alter table public.staff enable row level security;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where email = lower(coalesce(auth.jwt()->>'email','')));
$$;
grant execute on function public.is_staff() to anon, authenticated;

create policy "staff read staff" on public.staff for select to authenticated using (public.is_staff());
create policy "owner manage staff" on public.staff for all to authenticated
  using (exists (select 1 from public.staff s where s.email = lower(auth.jwt()->>'email') and s.role in ('owner','manager')))
  with check (exists (select 1 from public.staff s where s.email = lower(auth.jwt()->>'email') and s.role in ('owner','manager')));

-- orders
drop policy if exists "staff all orders" on public.orders;
create policy "staff all orders" on public.orders for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "customer own orders" on public.orders for select to authenticated
  using (lower(data->'customer'->>'email') = lower(auth.jwt()->>'email'));
create policy "customer place order" on public.orders for insert to authenticated with check (status = 'received');

-- config
drop policy if exists "staff all config" on public.config;
create policy "staff all config" on public.config for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "auth read config" on public.config for select to authenticated using (true);

-- customers
drop policy if exists "staff all customers" on public.customers;
create policy "staff all customers" on public.customers for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "auth upsert customer" on public.customers for insert to authenticated with check (true);
create policy "auth update customer" on public.customers for update to authenticated using (true) with check (true);

insert into public.staff (email, name, role) values ('qasralhalaweyat@gmail.com', 'Qasr Al Halaweyat', 'owner') on conflict do nothing;
