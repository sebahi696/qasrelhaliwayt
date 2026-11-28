-- Web Push subscriptions of staff devices (for new-order notifications)
create table if not exists public.push_subs (
  endpoint   text primary key,
  email      text not null,
  sub        jsonb not null,
  ua         text,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
create policy "staff own push subs" on public.push_subs for all to authenticated
  using (public.is_staff() and email = lower(auth.jwt()->>'email')) with check (public.is_staff() and email = lower(auth.jwt()->>'email'));
