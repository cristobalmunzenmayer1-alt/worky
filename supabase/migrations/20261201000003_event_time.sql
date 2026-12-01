-- Hora opcional para eventos del calendario (usada también por el Cierre del día por voz).
alter table public.events add column if not exists time time;
