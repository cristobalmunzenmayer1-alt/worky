-- Quita los recordatorios automáticos por correo (solo queda el aviso dentro de la app)
-- y reemplaza la contraseña temporal por una contraseña elegida por el cliente,
-- que el administrador asigna desde el panel.

drop function if exists public.cron_due_reminders(text, int);
drop function if exists public.cron_mark_reminded(text, uuid, text, timestamptz);
drop function if exists public.cron_bank_details(text);
drop function if exists private.check_cron_token(text);
drop table if exists private.cron_config;
drop schema if exists private;
drop table if exists public.reminder_log;

drop function if exists public.admin_reset_password(uuid);

create or replace function public.admin_set_password(p_user uuid, p_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'No se puede cambiar la contraseña de un administrador desde aquí';
  end if;
  if p_password is null or length(p_password) < 8 or length(p_password) > 72 then
    raise exception 'La contraseña debe tener entre 8 y 72 caracteres';
  end if;
  update auth.users
    set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')),
        updated_at = now()
    where id = p_user;
  if not found then
    raise exception 'El cliente no existe';
  end if;
end;
$$;

revoke execute on function public.admin_set_password(uuid, text) from public, anon;
grant execute on function public.admin_set_password(uuid, text) to authenticated;
