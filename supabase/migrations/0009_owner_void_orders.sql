-- 0009 · Owner-only "void" for test / not-real orders (1 Dec 2026)
-- Before: the policy "staff all orders" (FOR ALL) let ANY staff login delete orders.
-- After : staff/manager can read, add and update orders; only an OWNER can remove one, and only through void_order(),
--         which moves it to an archive (voided_orders) so a mistake can be restored. Voided orders vanish from
--         the panel, reports, customer stats and the customer's tracking as if they never existed.

drop policy if exists "staff all orders" on public.orders;
drop policy if exists "staff read orders" on public.orders;
drop policy if exists "staff add orders" on public.orders;
drop policy if exists "staff update orders" on public.orders;
drop policy if exists "owner delete orders" on public.orders;
create policy "staff read orders"   on public.orders for select to authenticated using (public.is_staff());
create policy "staff add orders"    on public.orders for insert to authenticated with check (public.is_staff());
create policy "staff update orders" on public.orders for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "owner delete orders" on public.orders for delete to authenticated using (public.staff_role() = 'owner');

create table if not exists public.voided_orders (
  id         text primary key,
  order_row  jsonb not null,            -- the full orders row as it was
  reason     text,
  voided_by  text,
  voided_at  timestamptz not null default now()
);
alter table public.voided_orders enable row level security;
drop policy if exists "owner read voided" on public.voided_orders;
create policy "owner read voided" on public.voided_orders for select to authenticated using (public.staff_role() = 'owner');

create or replace function public.void_order(p_id text, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.orders;
begin
  if coalesce(public.staff_role(), '') <> 'owner' then raise exception 'only an owner can void orders'; end if;
  select * into r from public.orders where id = p_id;
  if not found then raise exception 'order % not found', p_id; end if;
  insert into public.voided_orders (id, order_row, reason, voided_by)
  values (r.id, to_jsonb(r), left(nullif(trim(p_reason), ''), 200), lower(coalesce(auth.jwt()->>'email', '')))
  on conflict (id) do update set order_row = excluded.order_row, reason = excluded.reason, voided_by = excluded.voided_by, voided_at = now();
  delete from public.orders where id = p_id;
end $$;

create or replace function public.restore_order(p_id text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.voided_orders;
begin
  if coalesce(public.staff_role(), '') <> 'owner' then raise exception 'only an owner can restore orders'; end if;
  select * into v from public.voided_orders where id = p_id;
  if not found then raise exception 'voided order % not found', p_id; end if;
  insert into public.orders select * from jsonb_populate_record(null::public.orders, v.order_row);
  delete from public.voided_orders where id = p_id;
end $$;

revoke all on function public.void_order(text, text) from public;
revoke all on function public.restore_order(text) from public;
grant execute on function public.void_order(text, text) to authenticated;
grant execute on function public.restore_order(text) to authenticated;
