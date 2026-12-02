-- 0011 · (2 Dec 2026)
-- 1) Staff list: managers could still edit public.staff directly (e.g. make themselves owner). Now: owners and managers can
--    READ the list; only owners can add, change or remove staff (the panel and /api/staff already enforce owner-only).
drop policy if exists "owner manage staff" on public.staff;
drop policy if exists "team read staff"    on public.staff;
drop policy if exists "owner add staff"    on public.staff;
drop policy if exists "owner change staff" on public.staff;
drop policy if exists "owner remove staff" on public.staff;
create policy "team read staff"    on public.staff for select to authenticated using (public.staff_role() in ('owner','manager'));
create policy "owner add staff"    on public.staff for insert to authenticated with check (public.staff_role() = 'owner');
create policy "owner change staff" on public.staff for update to authenticated using (public.staff_role() = 'owner') with check (public.staff_role() = 'owner');
create policy "owner remove staff" on public.staff for delete to authenticated using (public.staff_role() = 'owner');

-- 2) Phones running the "Qasr Staff" Android app (background ringing). Token stored hashed; only the server key can read it.
create table if not exists public.ring_devices (
  token_hash text primary key,
  email      text not null,
  label      text,
  created_at timestamptz not null default now(),
  last_seen  timestamptz
);
alter table public.ring_devices enable row level security;   -- no policies: not reachable with the public/staff keys
