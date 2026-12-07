-- WORKY — Cumplimiento legal (Ley 21.719 de datos personales y Ley 19.496 del consumidor).
--  * Registro de aceptación de Términos y Privacidad (fecha y versión).
--  * Eliminación de la propia cuenta (derecho de supresión).
--  * Solicitudes de privacidad y reclamos, con plazo de respuesta.
--  * Bitácora de acciones de administración (responsabilidad proactiva).
--  * Número de boleta en los pagos aprobados y aviso de retracto aceptado.

-- ---------------------------------------------------------------------------
-- 1. Aceptación de términos
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists terms_version text,
  add column if not exists terms_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref uuid;
  v_terms text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'terms_version', '')), '');
begin
  select p.id into v_ref from public.profiles p
  where p.referral_code = upper(btrim(coalesce(new.raw_user_meta_data ->> 'ref', '')));

  insert into public.profiles (id, full_name, referral_code, referred_by, terms_version, terms_accepted_at)
  values (
    new.id,
    nullif(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ''),
    public.gen_referral_code(),
    case when v_ref is distinct from new.id then v_ref end,
    left(v_terms, 20),
    case when v_terms is not null then now() end
  );
  return new;
end;
$$;

create or replace function public.accept_terms(p_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  if p_version is null or length(btrim(p_version)) = 0 or length(p_version) > 20 then raise exception 'Versión inválida'; end if;
  update public.profiles set terms_version = btrim(p_version), terms_accepted_at = now() where id = auth.uid();
end;
$$;
revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Bitácora de administración
-- ---------------------------------------------------------------------------
create table if not exists public.admin_audit (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  admin_email text,
  action text not null,
  target_user uuid,
  target_email text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit (created_at desc);
alter table public.admin_audit enable row level security;
revoke all on public.admin_audit from anon, authenticated;

create or replace function public.log_admin(p_action text, p_target uuid, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit (admin_id, admin_email, action, target_user, target_email, details)
  values (
    auth.uid(),
    (select email from auth.users where id = auth.uid()),
    p_action,
    p_target,
    (select email from auth.users where id = p_target),
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;
revoke execute on function public.log_admin(text, uuid, jsonb) from public, anon, authenticated;

create or replace function public.admin_list_audit(p_limit int default 50)
returns table (created_at timestamptz, admin_email text, action text, target_email text, details jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query
    select a.created_at, a.admin_email, a.action, a.target_email, a.details
    from public.admin_audit a order by a.created_at desc limit least(greatest(p_limit, 1), 200);
end;
$$;
revoke execute on function public.admin_list_audit(int) from public, anon;
grant execute on function public.admin_list_audit(int) to authenticated;

-- Activar / desactivar (con bitácora y premio de referidos)
create or replace function public.admin_set_access(p_user uuid, p_action text, p_months int default 1)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_months < 1 or p_months > 24 then
    raise exception 'Cantidad de meses inválida';
  end if;
  if p_action = 'activate' then
    insert into public.subscriptions (user_id, provider, status, current_period_end, updated_at)
    values (p_user, 'transferencia', 'active', now() + make_interval(months => p_months), now())
    on conflict (user_id) do update set
      provider = 'transferencia',
      status = 'active',
      current_period_end = greatest(coalesce(public.subscriptions.current_period_end, now()), now()) + make_interval(months => p_months),
      updated_at = now();
    perform public.log_admin('activar', p_user, jsonb_build_object('meses', p_months));
    perform public.grant_referral_reward(p_user);
  elsif p_action = 'deactivate' then
    insert into public.subscriptions (user_id, provider, status, current_period_end, updated_at)
    values (p_user, 'transferencia', 'cancelled', now(), now())
    on conflict (user_id) do update set
      status = 'cancelled',
      current_period_end = now(),
      updated_at = now();
    perform public.log_admin('desactivar', p_user);
  else
    raise exception 'Acción inválida';
  end if;
end;
$$;

-- Cambiar contraseña (con bitácora; nunca se guarda la contraseña)
create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'No se puede cambiar la contraseña de un administrador desde aquí';
  end if;
  if p_password is null or length(p_password) < 8 or length(p_password) > 72 then
    raise exception 'La contraseña debe tener entre 8 y 72 caracteres';
  end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
        updated_at = now()
    where id = p_user;
  if not found then
    raise exception 'El cliente no existe';
  end if;
  perform public.log_admin('cambiar_contraseña', p_user);
end;
$$;

-- Eliminar cliente (se registra el correo antes de borrar)
create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'No puedes eliminar tu propia cuenta';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'No se puede eliminar a un administrador';
  end if;
  perform public.log_admin('eliminar_cuenta', p_user);
  delete from auth.users where id = p_user;
  if not found then
    raise exception 'El cliente no existe';
  end if;
end;
$$;

-- Mensajes (se registra el envío, no el contenido)
create or replace function public.admin_send_message(p_user uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_body is null or length(btrim(p_body)) = 0 then
    raise exception 'Escribe un mensaje';
  end if;
  if length(btrim(p_body)) > 1000 then
    raise exception 'El mensaje puede tener hasta 1000 caracteres';
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    raise exception 'El cliente no existe';
  end if;
  insert into public.client_messages (user_id, body) values (p_user, btrim(p_body)) returning id into v_id;
  perform public.log_admin('enviar_mensaje', p_user);
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Pagos: boleta y aviso de retracto
-- ---------------------------------------------------------------------------
alter table public.payment_reports
  add column if not exists boleta text check (boleta is null or length(boleta) <= 40),
  add column if not exists withdrawal_notice_accepted boolean not null default false;

drop function if exists public.admin_review_payment(uuid, boolean);
create or replace function public.admin_review_payment(p_report uuid, p_approve boolean, p_boleta text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  update public.payment_reports
    set status = case when p_approve then 'approved' else 'rejected' end,
        reviewed_at = now(),
        boleta = case when p_approve then nullif(btrim(coalesce(p_boleta, '')), '') end
    where id = p_report and status = 'pending'
    returning user_id into v_user;
  if v_user is null then
    raise exception 'El aviso no existe o ya fue revisado';
  end if;
  perform public.log_admin(case when p_approve then 'aprobar_pago' else 'rechazar_pago' end, v_user,
    jsonb_build_object('boleta', nullif(btrim(coalesce(p_boleta, '')), '')));
  if p_approve then
    perform public.admin_set_access(v_user, 'activate', 1);
  end if;
end;
$$;
revoke execute on function public.admin_review_payment(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_payment(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Solicitudes de privacidad y reclamos
-- ---------------------------------------------------------------------------
create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  email text not null,
  kind text not null check (kind in ('acceso', 'rectificacion', 'supresion', 'oposicion', 'portabilidad', 'bloqueo', 'reclamo', 'otro')),
  message text not null check (length(btrim(message)) between 1 and 2000),
  status text not null default 'pendiente' check (status in ('pendiente', 'respondida')),
  response text check (response is null or length(response) <= 2000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists privacy_requests_status_idx on public.privacy_requests (status, created_at);
alter table public.privacy_requests enable row level security;

drop policy if exists "privacy_requests_select_own" on public.privacy_requests;
create policy "privacy_requests_select_own" on public.privacy_requests
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "privacy_requests_insert_own" on public.privacy_requests;
create policy "privacy_requests_insert_own" on public.privacy_requests
  for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pendiente' and response is null and resolved_at is null);
revoke update, delete on public.privacy_requests from anon, authenticated;

create or replace function public.admin_list_privacy_requests()
returns table (id uuid, email text, kind text, message text, status text, response text, created_at timestamptz, resolved_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query
    select r.id, r.email, r.kind, r.message, r.status, r.response, r.created_at, r.resolved_at
    from public.privacy_requests r
    order by (r.status = 'pendiente') desc, r.created_at desc
    limit 100;
end;
$$;

create or replace function public.admin_resolve_privacy_request(p_id uuid, p_response text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare v_user uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado' using errcode = '42501'; end if;
  if p_response is null or length(btrim(p_response)) = 0 then raise exception 'Escribe la respuesta'; end if;
  update public.privacy_requests
    set status = 'respondida', response = left(btrim(p_response), 2000), resolved_at = now()
    where id = p_id and status = 'pendiente'
    returning user_id into v_user;
  if not found then raise exception 'La solicitud no existe o ya fue respondida'; end if;
  if v_user is not null then
    insert into public.client_messages (user_id, body)
    values (v_user, 'Respuesta a tu solicitud de privacidad: ' || left(btrim(p_response), 900));
  end if;
  perform public.log_admin('responder_solicitud', v_user, jsonb_build_object('solicitud', p_id));
end;
$$;
revoke execute on function public.admin_list_privacy_requests() from public, anon;
revoke execute on function public.admin_resolve_privacy_request(uuid, text) from public, anon;
grant execute on function public.admin_list_privacy_requests() to authenticated;
grant execute on function public.admin_resolve_privacy_request(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5. Eliminar la propia cuenta
-- ---------------------------------------------------------------------------
create or replace function public.delete_my_account(p_confirm_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_email text;
begin
  if v_me is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  if exists (select 1 from public.admins where user_id = v_me) then
    raise exception 'Un administrador no puede eliminar su cuenta desde aquí';
  end if;
  select email into v_email from auth.users where id = v_me;
  if lower(btrim(coalesce(p_confirm_email, ''))) <> lower(v_email) then
    raise exception 'El correo no coincide con el de tu cuenta';
  end if;
  insert into public.admin_audit (admin_id, admin_email, action, target_user, target_email)
  values (v_me, v_email, 'cliente_elimino_su_cuenta', v_me, v_email);
  delete from auth.users where id = v_me;
end;
$$;
revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;

-- El cliente no puede inventar un número de boleta en su aviso.
drop policy if exists "payment_reports_insert_own" on public.payment_reports;
create policy "payment_reports_insert_own" on public.payment_reports
  for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending' and reviewed_at is null and boleta is null);

-- El correo de la solicitud siempre es el de la cuenta (no se puede suplantar).
create or replace function public.privacy_request_set_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null then
    select email into new.email from auth.users where id = new.user_id;
  end if;
  return new;
end;
$$;
drop trigger if exists privacy_request_set_email on public.privacy_requests;
create trigger privacy_request_set_email before insert on public.privacy_requests
  for each row execute function public.privacy_request_set_email();
