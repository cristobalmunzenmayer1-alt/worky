-- Contraseña temporal generada por un administrador (para clientes que olvidaron
-- su contraseña, sin depender del envío de correos de Supabase).
create or replace function public.admin_reset_password(p_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pass text;
  v_chars text := 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  i int;
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'No se puede cambiar la contraseña de un administrador desde aquí';
  end if;
  v_pass := '';
  for i in 1..10 loop
    v_pass := v_pass || substr(v_chars, 1 + floor(random() * length(v_chars))::int, 1);
  end loop;
  update auth.users
    set encrypted_password = extensions.crypt(v_pass, extensions.gen_salt('bf')),
        updated_at = now()
    where id = p_user;
  if not found then
    raise exception 'El cliente no existe';
  end if;
  return v_pass;
end;
$$;

revoke execute on function public.admin_reset_password(uuid) from public, anon;
grant execute on function public.admin_reset_password(uuid) to authenticated;
