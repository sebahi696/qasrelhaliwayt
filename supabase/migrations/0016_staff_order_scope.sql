-- Staff see only the orders they handle: 'staff' = Lebanon (delivery/pickup), 'staff_intl' = international (DHL),
-- 'staff_all' / manager / owner = everything. Enforced in the database (and so also in live updates), not just hidden in the panel.
create or replace function public.order_in_scope(t text) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.staff_role() when 'staff' then t <> 'intl' when 'staff_intl' then t = 'intl' else public.is_staff() end;
$$;
grant execute on function public.order_in_scope(text) to authenticated;

drop policy if exists "staff read orders"   on public.orders;
drop policy if exists "staff add orders"    on public.orders;
drop policy if exists "staff update orders" on public.orders;
create policy "staff read orders"   on public.orders for select to authenticated using (public.is_staff() and public.order_in_scope(type));
create policy "staff add orders"    on public.orders for insert to authenticated with check (public.is_staff() and public.order_in_scope(type));
create policy "staff update orders" on public.orders for update to authenticated using (public.is_staff() and public.order_in_scope(type)) with check (public.is_staff() and public.order_in_scope(type));
