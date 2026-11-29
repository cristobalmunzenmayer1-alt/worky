-- WORKY — esquema inicial
-- Todas las tablas de usuario tienen Row Level Security: cada usuario solo
-- puede leer y modificar sus propias filas. La tabla `subscriptions` solo la
-- escribe el servidor (service role) a partir de webhooks verificados.

-- ---------------------------------------------------------------------------
-- Perfiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  currency text not null default 'CLP',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Crea el perfil automáticamente al registrarse.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Finanzas
-- ---------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  category text not null check (category in
    ('alimentacion','transporte','entretenimiento','compras','educacion','salud','hogar','otros')),
  description text not null default '',
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index expenses_user_date_idx on public.expenses (user_id, date desc);

create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  category text not null check (category in
    ('sueldo','freelance','negocio','inversiones','regalo','reembolso','otros')),
  description text not null default '',
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index incomes_user_date_idx on public.incomes (user_id, date desc);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  category text not null check (category in
    ('alimentacion','transporte','entretenimiento','compras','educacion','salud','hogar','otros')),
  limit_amount numeric(14, 2) not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  unique (user_id, month, category)
);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  target_amount numeric(14, 2) not null check (target_amount > 0),
  target_date date,
  created_at timestamptz not null default now()
);

create table public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.savings_goals (id) on delete cascade,
  amount numeric(14, 2) not null check (amount <> 0),
  note text not null default '',
  date date not null default current_date,
  created_at timestamptz not null default now()
);
create index savings_contributions_goal_idx on public.savings_contributions (goal_id);
create index savings_contributions_user_idx on public.savings_contributions (user_id);

-- ---------------------------------------------------------------------------
-- Organización personal
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  kind text not null default 'recordatorio' check (kind in ('pago','fecha','recordatorio')),
  date date not null,
  amount numeric(14, 2) check (amount is null or amount > 0),
  notes text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index events_user_date_idx on public.events (user_id, date);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 160),
  description text not null default '',
  target_date date,
  progress int not null default 0 check (progress between 0 and 100),
  status text not null default 'pendiente' check (status in ('pendiente','en_progreso','completado')),
  created_at timestamptz not null default now()
);
create index goals_user_idx on public.goals (user_id);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  created_at timestamptz not null default now()
);
create index habits_user_idx on public.habits (user_id);

create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  date date not null,
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);
create index habit_logs_user_idx on public.habit_logs (user_id, date);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  due_date date,
  done boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index tasks_user_idx on public.tasks (user_id);

-- ---------------------------------------------------------------------------
-- Suscripciones (solo escritura desde el servidor)
-- ---------------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  provider text not null default 'mercadopago',
  provider_subscription_id text unique,
  status text not null default 'pending'
    check (status in ('pending','active','paused','cancelled','past_due')),
  amount numeric(14, 2) not null default 9999,
  currency text not null default 'CLP',
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Registro de notificaciones recibidas del proveedor de pagos (auditoría).
create table public.payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_type text,
  resource_id text,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.expenses enable row level security;
alter table public.incomes enable row level security;
alter table public.budgets enable row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_contributions enable row level security;
alter table public.events enable row level security;
alter table public.goals enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.tasks enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payment_events enable row level security;
-- payment_events no tiene políticas: solo el service role puede acceder.

-- Perfiles: el usuario lee y edita solo su perfil (el insert lo hace el trigger).
create policy "profiles_select_own" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Tablas de propiedad simple: CRUD solo sobre filas propias.
do $$
declare t text;
begin
  foreach t in array array['expenses','incomes','budgets','savings_goals','events','goals','habits','tasks']
  loop
    execute format('create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t || '_select_own', t);
    execute format('create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t || '_insert_own', t);
    execute format('create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t || '_update_own', t);
    execute format('create policy %I on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t || '_delete_own', t);
  end loop;
end $$;

-- Tablas hijas: además de ser dueño de la fila, el registro padre debe ser propio.
create policy "savings_contributions_select_own" on public.savings_contributions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "savings_contributions_insert_own" on public.savings_contributions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.savings_goals g where g.id = goal_id and g.user_id = (select auth.uid()))
  );
create policy "savings_contributions_update_own" on public.savings_contributions
  for update to authenticated using ((select auth.uid()) = user_id) with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.savings_goals g where g.id = goal_id and g.user_id = (select auth.uid()))
  );
create policy "savings_contributions_delete_own" on public.savings_contributions
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "habit_logs_select_own" on public.habit_logs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "habit_logs_insert_own" on public.habit_logs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid()))
  );
create policy "habit_logs_delete_own" on public.habit_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Suscripciones: el usuario solo puede LEER la suya. Nunca escribirla.
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

-- Los usuarios no pueden cambiar el dueño de una fila ni tocar columnas de otros.
revoke all on public.payment_events from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
revoke all on all tables in schema public from anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
