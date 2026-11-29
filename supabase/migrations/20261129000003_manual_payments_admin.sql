-- WORKY — Pagos por transferencia bancaria y panel de administración.
-- Reemplaza la integración con Mercado Pago: el administrador revisa los
-- avisos de transferencia y activa o desactiva clientes manualmente.

-- ---------------------------------------------------------------------------
-- Administradores
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Datos bancarios (una sola fila, editable solo por administradores)
-- ---------------------------------------------------------------------------
create table public.bank_details (
  id int primary key default 1 check (id = 1),
  bank text not null default '',
  account_type text not null default '',
  account_number text not null default '',
  holder_name text not null default '',
  holder_rut text not null default '',
  email text not null default '',
  updated_at timestamptz not null default now()
);
insert into public.bank_details (id) values (1);
alter table public.bank_details enable row level security;
create policy "bank_details_read" on public.bank_details
  for select to authenticated using (true);
create policy "bank_details_admin_update" on public.bank_details
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
revoke insert, delete on public.bank_details from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Avisos de transferencia enviados por los clientes
-- ---------------------------------------------------------------------------
create table public.payment_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  transfer_date date not null,
  note text not null default '' check (length(note) <= 300),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index payment_reports_user_idx on public.payment_reports (user_id, created_at desc);
create index payment_reports_status_idx on public.payment_reports (status);
alter table public.payment_reports enable row level security;

create policy "payment_reports_select" on public.payment_reports
  for select to authenticated using ((select auth.uid()) = user_id or (select public.is_admin()));
-- El cliente solo puede crear avisos propios y siempre en estado "pending".
create policy "payment_reports_insert_own" on public.payment_reports
  for insert to authenticated with check ((select auth.uid()) = user_id and status = 'pending' and reviewed_at is null);
-- Nadie actualiza ni borra directamente: el administrador usa admin_review_payment().
revoke update, delete on public.payment_reports from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Suscripciones: ahora son manuales
-- ---------------------------------------------------------------------------
alter table public.subscriptions alter column provider set default 'transferencia';
drop table if exists public.payment_events;

-- ---------------------------------------------------------------------------
-- Funciones de administración (verifican is_admin() en el servidor)
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_clients()
returns table (
  user_id uuid,
  email text,
  full_name text,
  created_at timestamptz,
  status text,
  current_period_end timestamptz,
  is_admin boolean,
  last_report_at timestamptz,
  pending_reports int,
  total_approved numeric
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
  select
    u.id,
    u.email::text,
    p.full_name,
    u.created_at,
    s.status,
    s.current_period_end,
    exists (select 1 from public.admins a where a.user_id = u.id),
    (select max(r.created_at) from public.payment_reports r where r.user_id = u.id),
    (select count(*)::int from public.payment_reports r where r.user_id = u.id and r.status = 'pending'),
    coalesce((select sum(r.amount) from public.payment_reports r where r.user_id = u.id and r.status = 'approved'), 0)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.subscriptions s on s.user_id = u.id
  order by u.created_at desc;
end;
$$;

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

create or replace function public.admin_review_payment(p_report uuid, p_approve boolean)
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
        reviewed_at = now()
    where id = p_report and status = 'pending'
    returning user_id into v_user;
  if v_user is null then
    raise exception 'El aviso no existe o ya fue revisado';
  end if;
  if p_approve then
    perform public.admin_set_access(v_user, 'activate', 1);
  end if;
end;
$$;

revoke execute on function public.admin_list_clients() from public, anon;
revoke execute on function public.admin_set_access(uuid, text, int) from public, anon;
revoke execute on function public.admin_review_payment(uuid, boolean) from public, anon;
grant execute on function public.admin_list_clients() to authenticated;
grant execute on function public.admin_set_access(uuid, text, int) to authenticated;
grant execute on function public.admin_review_payment(uuid, boolean) to authenticated;
