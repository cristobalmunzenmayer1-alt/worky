-- Importación de cartolas bancarias.
-- source: de dónde viene el movimiento. import_hash: huella para no importar dos veces lo mismo.
alter table public.expenses add column if not exists source text not null default 'manual' check (source in ('manual', 'cartola'));
alter table public.expenses add column if not exists import_hash text;
alter table public.incomes add column if not exists source text not null default 'manual' check (source in ('manual', 'cartola'));
alter table public.incomes add column if not exists import_hash text;
-- NULL no choca con NULL en un índice único, así que los registros manuales no se ven afectados.
alter table public.expenses add constraint expenses_user_import_hash_key unique (user_id, import_hash);
alter table public.incomes add constraint incomes_user_import_hash_key unique (user_id, import_hash);

-- Reglas de categoría que el usuario "enseña" al corregir una sugerencia.
create table public.category_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  pattern text not null check (length(pattern) between 2 and 80),
  category text not null,
  created_at timestamptz not null default now(),
  unique (user_id, kind, pattern)
);
alter table public.category_rules enable row level security;
create policy "category_rules_select_own" on public.category_rules for select to authenticated using ((select auth.uid()) = user_id);
create policy "category_rules_insert_own" on public.category_rules for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "category_rules_update_own" on public.category_rules for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "category_rules_delete_own" on public.category_rules for delete to authenticated using ((select auth.uid()) = user_id);
