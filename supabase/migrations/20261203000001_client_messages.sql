-- Mensajes personalizados del administrador a un cliente, que el cliente ve dentro de la app.
create table if not exists public.client_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists client_messages_user_idx on public.client_messages (user_id, created_at desc);

alter table public.client_messages enable row level security;

-- El cliente solo ve sus mensajes. No puede crearlos ni borrarlos.
drop policy if exists "client_messages_select_own" on public.client_messages;
create policy "client_messages_select_own" on public.client_messages
  for select to authenticated using ((select auth.uid()) = user_id);

-- Marcar como leído: solo los propios (las demás columnas se protegen con el permiso de columna).
drop policy if exists "client_messages_mark_read_own" on public.client_messages;
create policy "client_messages_mark_read_own" on public.client_messages
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke update on public.client_messages from authenticated, anon;
grant update (read_at) on public.client_messages to authenticated;
revoke insert, delete on public.client_messages from authenticated, anon;

-- Enviar (solo administradores)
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
  return v_id;
end;
$$;

-- Historial de mensajes de un cliente (solo administradores)
create or replace function public.admin_list_messages(p_user uuid)
returns table (id uuid, body text, created_at timestamptz, read_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
    select m.id, m.body, m.created_at, m.read_at from public.client_messages m
    where m.user_id = p_user order by m.created_at desc limit 50;
end;
$$;

-- Borrar un mensaje enviado (solo administradores)
create or replace function public.admin_delete_message(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  delete from public.client_messages where id = p_id;
end;
$$;

revoke execute on function public.admin_send_message(uuid, text) from public, anon;
revoke execute on function public.admin_list_messages(uuid) from public, anon;
revoke execute on function public.admin_delete_message(uuid) from public, anon;
grant execute on function public.admin_send_message(uuid, text) to authenticated;
grant execute on function public.admin_list_messages(uuid) to authenticated;
grant execute on function public.admin_delete_message(uuid) to authenticated;
