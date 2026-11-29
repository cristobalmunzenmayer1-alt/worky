-- Índice para la FK user_id de savings_goals (recomendado por el advisor de Supabase)
create index if not exists savings_goals_user_idx on public.savings_goals (user_id);
