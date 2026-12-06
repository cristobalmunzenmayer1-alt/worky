-- WORKY — Invita a un amigo: por cada amigo que se registra con tu enlace y paga
-- al menos un mes, ganas 1 mes gratis. El premio se entrega una sola vez por amigo,
-- y solo cuando un administrador aprueba su pago (nunca por meses regalados).

-- ---------------------------------------------------------------------------
-- Columnas en el perfil
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column if not exists referral_code text unique,
  add column if not exists referred_by uuid references auth.users (id) on delete set null,
  add column if not exists referral_rewarded_at timestamptz;

alter table public.profiles drop constraint if exists profiles_not_self_referred;
alter table public.profiles add constraint profiles_not_self_referred check (referred_by is null or referred_by <> id);
create index if not exists profiles_referred_by_idx on public.profiles (referred_by);

-- El cliente solo puede editar su nombre y moneda; el código, quién lo invitó y
-- el premio solo los cambian funciones de la base de datos.
revoke update on public.profiles from authenticated, anon;
grant update (full_name, currency, updated_at) on public.profiles to authenticated;

-- Código corto y fácil de dictar (sin 0/O ni 1/I/L).
create or replace function public.gen_referral_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where referral_code = code);
  end loop;
  return code;
end;
$$;
revoke execute on function public.gen_referral_code() from public, anon, authenticated;

update public.profiles set referral_code = public.gen_referral_code() where referral_code is null;
alter table public.profiles alter column referral_code set not null;

-- ---------------------------------------------------------------------------
-- Registro: guarda el código del amigo que invitó (viene en los metadatos "ref")
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_ref uuid;
begin
  select p.id into v_ref from public.profiles p
  where p.referral_code = upper(btrim(coalesce(new.raw_user_meta_data ->> 'ref', '')));

  insert into public.profiles (id, full_name, referral_code, referred_by)
  values (
    new.id,
    nullif(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), ''),
    public.gen_referral_code(),
    case when v_ref is distinct from new.id then v_ref end
  );
  return new;
end;
$$;

-- Para quien se registra con Google/Apple (no se pueden enviar metadatos):
-- la app llama a esta función justo después del primer ingreso.
create or replace function public.claim_referral(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_ref uuid;
  v_created timestamptz;
begin
  if v_me is null then return 'sin_sesion'; end if;
  select p.id into v_ref from public.profiles p where p.referral_code = upper(btrim(coalesce(p_code, '')));
  if v_ref is null then return 'codigo_invalido'; end if;
  if v_ref = v_me then return 'propio'; end if;
  if exists (select 1 from public.profiles where id = v_me and referred_by is not null) then return 'ya_tenia'; end if;
  select created_at into v_created from auth.users where id = v_me;
  -- Solo cuentas nuevas que nunca han pagado.
  if v_created < now() - interval '3 days' then return 'cuenta_antigua'; end if;
  if exists (select 1 from public.subscriptions where user_id = v_me and status = 'active') then return 'cuenta_antigua'; end if;
  update public.profiles set referred_by = v_ref where id = v_me;
  return 'ok';
end;
$$;
revoke execute on function public.claim_referral(text) from public, anon;
grant execute on function public.claim_referral(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Premio: +1 mes al que invitó (una vez por amigo)
-- ---------------------------------------------------------------------------
create or replace function public.grant_referral_reward(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref uuid;
  v_ref_created timestamptz;
  v_name text;
begin
  select referred_by into v_ref from public.profiles
  where id = p_user and referred_by is not null and referral_rewarded_at is null
  for update;
  if v_ref is null then return; end if;

  update public.profiles set referral_rewarded_at = now() where id = p_user;

  -- El mes gratis se suma al final de lo que ya tenga: plan pagado o prueba gratuita.
  select created_at into v_ref_created from auth.users where id = v_ref;
  insert into public.subscriptions (user_id, provider, status, current_period_end, updated_at)
  values (v_ref, 'referido', 'active', greatest(now(), v_ref_created + interval '7 days') + interval '1 month', now())
  on conflict (user_id) do update set
    status = 'active',
    current_period_end = greatest(
      case when public.subscriptions.status = 'active' then coalesce(public.subscriptions.current_period_end, now()) else now() end,
      v_ref_created + interval '7 days',
      now()
    ) + interval '1 month',
    updated_at = now();

  select coalesce(nullif(split_part(p.full_name, ' ', 1), ''), 'Un amigo') into v_name from public.profiles p where p.id = p_user;
  insert into public.client_messages (user_id, body)
  values (v_ref, '🎉 ' || v_name || ' se suscribió a WORKY con tu invitación. ¡Ganaste 1 mes gratis! Ya está sumado a tu plan.');
end;
$$;
revoke execute on function public.grant_referral_reward(uuid) from public, anon, authenticated;

-- Activar un mes (pago aprobado o activación manual) entrega el premio al que invitó.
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
    perform public.grant_referral_reward(p_user);
  elsif p_action = 'deactivate' then
    insert into public.subscriptions (user_id, provider, status, current_period_end, updated_at)
    values (p_user, 'transferencia', 'cancelled', now(), now())
    on conflict (user_id) do update set
      status = 'cancelled',
      current_period_end = now(),
      updated_at = now();
  else
    raise exception 'Acción inválida';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Resumen para la página "Invita y gana"
-- ---------------------------------------------------------------------------
create or replace function public.my_referrals()
returns table (code text, invited int, subscribed int, months_earned int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    me.referral_code,
    (select count(*)::int from public.profiles f where f.referred_by = me.id),
    (select count(*)::int from public.profiles f where f.referred_by = me.id and f.referral_rewarded_at is not null),
    (select count(*)::int from public.profiles f where f.referred_by = me.id and f.referral_rewarded_at is not null)
  from public.profiles me
  where me.id = (select auth.uid());
$$;
revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;
