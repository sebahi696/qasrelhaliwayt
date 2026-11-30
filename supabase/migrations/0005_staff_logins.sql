-- Staff logins managed entirely from the panel (via /api/staff with the service key). No confirmation e-mails, no Auth admin API.
create extension if not exists pgcrypto;

create or replace function public.create_staff_login(p_email text, p_password text, p_name text default null) returns text
language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_email text := lower(trim(p_email)); v_id uuid; v_new boolean := false;
begin
  if length(coalesce(p_password,'')) < 8 then raise exception 'password: at least 8 characters'; end if;
  select id into v_id from auth.users where lower(email) = v_email;
  if v_id is null then
    v_id := gen_random_uuid(); v_new := true;
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change, is_sso_user)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, crypt(p_password, gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', coalesce(p_name,'')), now(), now(), '', '', '', '', false);
    insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', v_id::text, now(), now(), now());
  else
    update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = v_id;
  end if;
  return case when v_new then 'created' else 'password_reset' end;
end $$;

create or replace function public.delete_staff_login(p_email text) returns boolean
language plpgsql security definer set search_path = public, auth as $$
begin
  delete from public.staff where email = lower(trim(p_email));
  delete from auth.users where lower(email) = lower(trim(p_email));
  return found;
end $$;

revoke execute on function public.create_staff_login(text, text, text) from public, anon, authenticated;
revoke execute on function public.delete_staff_login(text) from public, anon, authenticated;
grant execute on function public.create_staff_login(text, text, text) to service_role;
grant execute on function public.delete_staff_login(text) to service_role;
