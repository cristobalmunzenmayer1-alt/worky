-- WORKY — Bienvenida guiada y "Tus primeros pasos".
-- onboarding guarda fechas por clave: welcome (bienvenida terminada u omitida),
-- close (primer cierre del día), app (abrió WORKY instalada), hidden (ocultó la tarjeta).
alter table public.profiles add column if not exists onboarding jsonb not null default '{}'::jsonb;

-- Clientes que ya existían no ven la bienvenida.
update public.profiles
set onboarding = jsonb_build_object('welcome', now(), 'hidden', now())
where onboarding = '{}'::jsonb;

create or replace function public.onboarding_mark(p_key text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sin sesión' using errcode = '42501'; end if;
  if p_key not in ('welcome', 'close', 'app', 'hidden') then raise exception 'Clave inválida'; end if;
  update public.profiles
  set onboarding = onboarding || jsonb_build_object(p_key, coalesce(onboarding -> p_key, to_jsonb(now()))),
      updated_at = now()
  where id = auth.uid();
end;
$$;
revoke execute on function public.onboarding_mark(text) from public, anon;
grant execute on function public.onboarding_mark(text) to authenticated;
