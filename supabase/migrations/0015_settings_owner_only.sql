-- Shop-wide settings (payments on/off, worldwide ordering, DHL live prices, loyalty, deals, drivers) are owner-only.
-- Managers keep writing the rest of config (menu, branches, countries, categories, promos, banners, rewards).
drop policy if exists "manager write config" on public.config;
drop policy if exists "manager update config" on public.config;
drop policy if exists "manager delete config" on public.config;
create policy "manager write config" on public.config for insert to authenticated
  with check (public.staff_role() = 'owner' or (public.staff_role() = 'manager' and kind <> 'settings'));
create policy "manager update config" on public.config for update to authenticated
  using (public.staff_role() = 'owner' or (public.staff_role() = 'manager' and kind <> 'settings'))
  with check (public.staff_role() = 'owner' or (public.staff_role() = 'manager' and kind <> 'settings'));
create policy "manager delete config" on public.config for delete to authenticated
  using (public.staff_role() = 'owner' or (public.staff_role() = 'manager' and kind <> 'settings'));
