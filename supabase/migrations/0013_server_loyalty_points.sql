-- 0013 · Loyalty points kept on the server (2 Dec 2026)
-- Before: points lived on the customer's phone (new users started with 240; anyone could edit them).
-- Now: a ledger of every point movement, keyed by the phone number's last 8 digits.
--   earn     — when an order becomes "delivered": round(total × cashbackPct% × pointsPerUsd)
--   welcome  — welcomeBonus, once per phone, on its first delivered order
--   redeem   — spent at order time by /api/order (server key only), only if the balance covers it
--   refund / unearn / unwelcome — reversed when an order is cancelled or voided
-- customers.points is kept in sync as a cached balance (the staff panel shows it).

create or replace function public.phone_key(p text) returns text
language sql immutable as $$ select right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 8) $$;

create table if not exists public.points_ledger (
  id         bigserial primary key,
  phone_key  text not null,
  delta      integer not null,
  reason     text not null,          -- opening | earn | welcome | redeem | refund | unearn | unwelcome | adjust
  order_id   text,
  note       text,
  created_at timestamptz not null default now()
);
create unique index if not exists points_ledger_once on public.points_ledger (order_id, reason) where order_id is not null;
create unique index if not exists points_ledger_welcome on public.points_ledger (phone_key) where reason = 'welcome';
create index if not exists points_ledger_key on public.points_ledger (phone_key);
alter table public.points_ledger enable row level security;
drop policy if exists "team read points" on public.points_ledger;
create policy "team read points" on public.points_ledger for select to authenticated using (public.staff_role() in ('owner','manager'));

create or replace function public.loyalty_cfg() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('pointsPerUsd', 10, 'cashbackPct', 5, 'welcomeBonus', 100, 'loyaltyOn', false)
         || coalesce((select data from public.config where kind = 'settings' and key = 'global'), '{}'::jsonb)
$$;

create or replace function public.points_balance(k text) returns integer
language sql stable security definer set search_path = public as $$
  select coalesce(sum(delta), 0)::int from public.points_ledger where phone_key = k
$$;

-- keep customers.points equal to the ledger balance
create or replace function public.points_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.customers set points = public.points_balance(new.phone_key) where public.phone_key(phone) = new.phone_key;
  return null;
end $$;
drop trigger if exists points_sync on public.points_ledger;
create trigger points_sync after insert on public.points_ledger for each row execute function public.points_sync();

-- reverse everything an order did (cancel / void)
create or replace function public.order_points_reverse(p_order text) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select * from public.points_ledger where order_id = p_order and reason in ('redeem', 'earn', 'welcome') loop
    insert into public.points_ledger (phone_key, delta, reason, order_id)
    values (r.phone_key, -r.delta, case r.reason when 'redeem' then 'refund' when 'earn' then 'unearn' else 'unwelcome' end, p_order)
    on conflict do nothing;
  end loop;
end $$;

-- earn on delivered, reverse on cancelled (works for staff panel, driver links and any other status change)
create or replace function public.orders_points() returns trigger
language plpgsql security definer set search_path = public as $$
declare c jsonb := public.loyalty_cfg(); k text := public.phone_key(new.customer_phone); e int;
begin
  if new.status is not distinct from old.status or length(k) < 6 then return new; end if;
  if new.status = 'delivered' and coalesce((c->>'loyaltyOn')::boolean, false) then
    e := round(coalesce(new.total, 0) * (c->>'cashbackPct')::numeric / 100 * (c->>'pointsPerUsd')::numeric);
    if e > 0 then insert into public.points_ledger (phone_key, delta, reason, order_id) values (k, e, 'earn', new.id) on conflict do nothing; end if;
    if (c->>'welcomeBonus')::int > 0 then
      insert into public.points_ledger (phone_key, delta, reason, order_id) values (k, (c->>'welcomeBonus')::int, 'welcome', new.id) on conflict do nothing;
    end if;
  elsif new.status = 'cancelled' then
    perform public.order_points_reverse(new.id);
  end if;
  return new;
end $$;
drop trigger if exists orders_points on public.orders;
create trigger orders_points after update of status on public.orders for each row execute function public.orders_points();

-- spend points for an order (called by /api/order with the server key). Raises if the balance is too low.
create or replace function public.redeem_points(p_phone text, p_order text, p_cost int) returns integer
language plpgsql security definer set search_path = public as $$
declare k text := public.phone_key(p_phone); bal int;
begin
  if p_cost is null or p_cost <= 0 then return public.points_balance(k); end if;
  if length(k) < 6 then raise exception 'phone required for points'; end if;
  perform pg_advisory_xact_lock(hashtext('points:' || k));
  bal := public.points_balance(k);
  if bal < p_cost then raise exception 'not enough points (have %, need %)', bal, p_cost; end if;
  insert into public.points_ledger (phone_key, delta, reason, order_id) values (k, -p_cost, 'redeem', p_order);
  return bal - p_cost;
end $$;

-- balance for the customer app (by phone)
create or replace function public.my_points(p_phone text) returns integer
language sql stable security definer set search_path = public as $$ select public.points_balance(public.phone_key(p_phone)) $$;

revoke all on function public.redeem_points(text, text, int) from public, anon, authenticated;
revoke all on function public.order_points_reverse(text) from public, anon, authenticated;
grant execute on function public.my_points(text) to anon, authenticated;

-- void_order (0009) now also gives back points
create or replace function public.void_order(p_id text, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.orders;
begin
  if coalesce(public.staff_role(), '') <> 'owner' then raise exception 'only an owner can void orders'; end if;
  select * into r from public.orders where id = p_id;
  if not found then raise exception 'order % not found', p_id; end if;
  perform public.order_points_reverse(p_id);
  insert into public.voided_orders (id, order_row, reason, voided_by)
  values (r.id, to_jsonb(r), left(nullif(trim(p_reason), ''), 200), lower(coalesce(auth.jwt()->>'email', '')))
  on conflict (id) do update set order_row = excluded.order_row, reason = excluded.reason, voided_by = excluded.voided_by, voided_at = now();
  delete from public.orders where id = p_id;
end $$;

-- opening balances: carry over any points already stored on customer rows
insert into public.points_ledger (phone_key, delta, reason, note)
select public.phone_key(phone), max(points), 'opening', 'balance before 2 Dec 2026'
from public.customers where coalesce(points, 0) > 0 and length(public.phone_key(phone)) >= 6
group by public.phone_key(phone);
