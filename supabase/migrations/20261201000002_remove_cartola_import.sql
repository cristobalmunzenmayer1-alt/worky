-- Se elimina la importación de cartolas.
drop table if exists public.category_rules;
alter table public.expenses drop constraint if exists expenses_user_import_hash_key;
alter table public.incomes  drop constraint if exists incomes_user_import_hash_key;
alter table public.expenses drop column if exists import_hash, drop column if exists source;
alter table public.incomes  drop column if exists import_hash, drop column if exists source;
