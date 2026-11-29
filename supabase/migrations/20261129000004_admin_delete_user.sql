-- Eliminación permanente de cuentas de clientes por un administrador.
-- Borra el usuario de auth.users; todas sus tablas se eliminan en cascada
-- (perfil, gastos, ingresos, presupuestos, ahorros, eventos, objetivos,
-- hábitos, tareas, avisos de pago y suscripción).

create or replace function public.admin_delete_user(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  if p_user = (select auth.uid()) then
    raise exception 'No puedes eliminar tu propia cuenta';
  end if;
  if exists (select 1 from public.admins where user_id = p_user) then
    raise exception 'No se puede eliminar a un administrador';
  end if;
  delete from auth.users where id = p_user;
  if not found then
    raise exception 'El cliente no existe';
  end if;
end;
$$;

revoke execute on function public.admin_delete_user(uuid) from public, anon;
grant execute on function public.admin_delete_user(uuid) to authenticated;
