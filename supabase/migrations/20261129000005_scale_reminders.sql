-- WORKY — Escalabilidad (agregados en la base de datos), paginación del panel,
-- teléfono opcional y recordatorios de pago automáticos.

-- ---------------------------------------------------------------------------
-- Teléfono opcional (para recordatorios por WhatsApp)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists phone text
  check (phone is null or length(phone) <= 20);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(left(new.raw_user_meta_data ->> 'phone', 20), '')
  );
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Agregados financieros (security invoker: RLS limita a los datos propios)
-- ---------------------------------------------------------------------------
create or replace function public.finance_totals()
returns table (total_income numeric, total_expense numeric, total_saved numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce((select sum(amount) from public.incomes where user_id = (select auth.uid())), 0),
    coalesce((select sum(amount) from public.expenses where user_id = (select auth.uid())), 0),
    coalesce((select sum(amount) from public.savings_contributions where user_id = (select auth.uid())), 0);
$$;

-- Totales por mes, tipo y categoría desde p_from (incluido).
create or replace function public.finance_monthly(p_from date)
returns table (month date, kind text, category text, total numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select date_trunc('month', date)::date, 'expense', category, sum(amount)
    from public.expenses where user_id = (select auth.uid()) and date >= p_from group by 1, 3
  union all
  select date_trunc('month', date)::date, 'income', category, sum(amount)
    from public.incomes where user_id = (select auth.uid()) and date >= p_from group by 1, 3
  union all
  select date_trunc('month', date)::date, 'saving', 'ahorro', sum(amount)
    from public.savings_contributions where user_id = (select auth.uid()) and date >= p_from group by 1;
$$;

create or replace function public.savings_progress()
returns table (goal_id uuid, saved numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select goal_id, sum(amount) from public.savings_contributions
  where user_id = (select auth.uid()) group by goal_id;
$$;

revoke execute on function public.finance_totals() from public, anon;
revoke execute on function public.finance_monthly(date) from public, anon;
revoke execute on function public.savings_progress() from public, anon;
grant execute on function public.finance_totals() to authenticated;
grant execute on function public.finance_monthly(date) to authenticated;
grant execute on function public.savings_progress() to authenticated;

-- ---------------------------------------------------------------------------
-- Panel de administración paginado
-- ---------------------------------------------------------------------------
drop function if exists public.admin_list_clients();

-- Estado de cada cliente calculado en un solo lugar.
create or replace function public.client_state(
  p_is_admin boolean, p_status text, p_end timestamptz, p_created timestamptz, p_trial_days int
) returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_is_admin then 'admin'
    when p_status = 'active' and (p_end is null or p_end > now()) then 'active'
    when p_status = 'cancelled' then 'disabled'
    when p_created + make_interval(days => p_trial_days) > now() then 'trial'
    else 'expired'
  end;
$$;

create or replace function public.admin_list_clients(
  p_search text default '',
  p_state text default '',
  p_trial_days int default 7,
  p_limit int default 50,
  p_offset int default 0
)
returns table (
  user_id uuid, email text, full_name text, phone text, created_at timestamptz,
  status text, current_period_end timestamptz, is_admin boolean, state text,
  due_at timestamptz, last_report_at timestamptz, pending_reports int,
  total_approved numeric, total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  with base as (
    select
      u.id as uid, u.email::text as em, p.full_name as fn, p.phone as ph, u.created_at as ca,
      s.status as st, s.current_period_end as pe,
      exists (select 1 from public.admins a where a.user_id = u.id) as adm
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.subscriptions s on s.user_id = u.id
  ), classified as (
    select b.*,
      public.client_state(b.adm, b.st, b.pe, b.ca, p_trial_days) as stt,
      case
        when b.st = 'active' then b.pe
        when b.st is distinct from 'cancelled' then b.ca + make_interval(days => p_trial_days)
      end as due
    from base b
  ), filtered as (
    select c.* from classified c
    where (coalesce(p_search, '') = '' or c.em ilike '%' || p_search || '%' or coalesce(c.fn, '') ilike '%' || p_search || '%')
      and (
        coalesce(p_state, '') = ''
        or c.stt = p_state
        or (p_state = 'due_soon' and c.stt in ('active', 'trial') and c.due <= now() + interval '5 days')
      )
  )
  select f.uid, f.em, f.fn, f.ph, f.ca, f.st, f.pe, f.adm, f.stt, f.due,
    (select max(r.created_at) from public.payment_reports r where r.user_id = f.uid),
    (select count(*)::int from public.payment_reports r where r.user_id = f.uid and r.status = 'pending'),
    coalesce((select sum(r.amount) from public.payment_reports r where r.user_id = f.uid and r.status = 'approved'), 0),
    count(*) over ()
  from filtered f
  order by
    (select count(*) from public.payment_reports r where r.user_id = f.uid and r.status = 'pending') desc,
    f.ca desc
  limit greatest(1, least(p_limit, 200)) offset greatest(0, p_offset);
end;
$$;

create or replace function public.admin_client_counts(p_trial_days int default 7)
returns table (state text, total bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  with c as (
    select
      public.client_state(exists (select 1 from public.admins a where a.user_id = u.id), s.status, s.current_period_end, u.created_at, p_trial_days) as stt,
      case when s.status = 'active' then s.current_period_end
           when s.status is distinct from 'cancelled' then u.created_at + make_interval(days => p_trial_days) end as due
    from auth.users u left join public.subscriptions s on s.user_id = u.id
  )
  select stt, count(*) from c group by stt
  union all
  select 'due_soon', count(*) from c where stt in ('active', 'trial') and due <= now() + interval '5 days';
end;
$$;

revoke execute on function public.client_state(boolean, text, timestamptz, timestamptz, int) from public, anon;
revoke execute on function public.admin_list_clients(text, text, int, int, int) from public, anon;
revoke execute on function public.admin_client_counts(int) from public, anon;
grant execute on function public.admin_list_clients(text, text, int, int, int) to authenticated;
grant execute on function public.admin_client_counts(int) to authenticated;

-- ---------------------------------------------------------------------------
-- Recordatorios automáticos por correo
-- ---------------------------------------------------------------------------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Hash del secreto que usa la tarea diaria de Vercel (el secreto vive solo en Vercel).
create table if not exists private.cron_config (
  id int primary key default 1 check (id = 1),
  token_hash text not null
);

create table if not exists public.reminder_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('trial_ending', 'trial_ended', 'plan_ending', 'plan_ended')),
  due_date date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, kind, due_date)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;

create or replace function private.check_cron_token(p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from private.cron_config
    where token_hash = extensions.crypt(p_token, token_hash)
  );
$$;

-- Clientes a los que hay que recordar hoy (aún no recordados para ese vencimiento).
create or replace function public.cron_due_reminders(p_token text, p_trial_days int default 7)
returns table (user_id uuid, email text, full_name text, kind text, due_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_token is null or not private.check_cron_token(p_token) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
  with c as (
    select u.id as uid, u.email::text as em, p.full_name as fn,
      case when s.status = 'active' then 'plan' else 'trial' end as typ,
      case when s.status = 'active' then s.current_period_end
           else u.created_at + make_interval(days => p_trial_days) end as due
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.subscriptions s on s.user_id = u.id
    where not exists (select 1 from public.admins a where a.user_id = u.id)
      and s.status is distinct from 'cancelled'
      and u.email is not null
  ), k as (
    select uid, em, fn, due,
      typ || case when due > now() then '_ending' else '_ended' end as knd
    from c
    where due is not null
      and due <= now() + interval '3 days'
      and due >= now() - interval '7 days'
  )
  select k.uid, k.em, k.fn, k.knd, k.due from k
  where not exists (
    select 1 from public.reminder_log l
    where l.user_id = k.uid and l.kind = k.knd and l.due_date = k.due::date
  );
end;
$$;

create or replace function public.cron_mark_reminded(p_token text, p_user uuid, p_kind text, p_due timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_token is null or not private.check_cron_token(p_token) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  insert into public.reminder_log (user_id, kind, due_date)
  values (p_user, p_kind, p_due::date)
  on conflict do nothing;
end;
$$;

-- Datos bancarios para incluir en el correo de recordatorio.
create or replace function public.cron_bank_details(p_token text)
returns setof public.bank_details
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_token is null or not private.check_cron_token(p_token) then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query select * from public.bank_details where id = 1;
end;
$$;

revoke execute on function private.check_cron_token(text) from public, anon, authenticated;
revoke execute on function public.cron_due_reminders(text, int) from public;
revoke execute on function public.cron_mark_reminded(text, uuid, text, timestamptz) from public;
revoke execute on function public.cron_bank_details(text) from public;
-- Protegidas por el secreto de la tarea diaria; las llama el servidor sin sesión.
grant execute on function public.cron_due_reminders(text, int) to anon;
grant execute on function public.cron_mark_reminded(text, uuid, text, timestamptz) to anon;
grant execute on function public.cron_bank_details(text) to anon;

-- Índices para los agregados
create index if not exists events_user_done_date_idx on public.events (user_id, done, date);

-- Las funciones de la tarea diaria solo las usa el servidor (rol anon + secreto).
revoke execute on function public.cron_due_reminders(text, int) from authenticated;
revoke execute on function public.cron_mark_reminded(text, uuid, text, timestamptz) from authenticated;
revoke execute on function public.cron_bank_details(text) from authenticated;
