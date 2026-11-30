-- Roles: staff = orders only · manager = orders + catalogue/branches/intl/marketing/customers · owner = everything.
-- Also fixes "infinite recursion detected in policy for relation staff" (policy queried its own table).
create or replace function public.staff_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.staff where email = lower(coalesce(auth.jwt()->>'email','')) limit 1;
$$;
grant execute on function public.staff_role() to anon, authenticated;

drop policy if exists "owner manage staff" on public.staff;
create policy "owner manage staff" on public.staff for all to authenticated
  using (public.staff_role() in ('owner','manager')) with check (public.staff_role() in ('owner','manager'));

drop policy if exists "staff all config" on public.config;
create policy "staff read config" on public.config for select to authenticated using (public.is_staff());
create policy "manager write config" on public.config for insert to authenticated with check (public.staff_role() in ('owner','manager'));
create policy "manager update config" on public.config for update to authenticated using (public.staff_role() in ('owner','manager')) with check (public.staff_role() in ('owner','manager'));
create policy "manager delete config" on public.config for delete to authenticated using (public.staff_role() in ('owner','manager'));

drop policy if exists "staff all customers" on public.customers;
create policy "manager all customers" on public.customers for all to authenticated
  using (public.staff_role() in ('owner','manager')) with check (public.staff_role() in ('owner','manager'));

-- Confirm a staff e-mail without the Auth admin API (called by /api/staff with the service key only).
create or replace function public.confirm_staff_user(p_email text) returns boolean
language plpgsql security definer set search_path = public, auth as $$
begin
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where lower(email) = lower(p_email);
  return found;
end $$;
revoke execute on function public.confirm_staff_user(text) from public, anon, authenticated;
grant execute on function public.confirm_staff_user(text) to service_role;
