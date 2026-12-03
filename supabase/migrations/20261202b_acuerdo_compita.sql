-- Acuerdo de vinculación del compita: quién debe aceptarlo y qué versión aceptó.
-- SOLO AGREGA dos columnas a compitas; nada existente cambia. Seguro de repetir. Ejecutar completo en el SQL Editor de Supabase.
-- La constancia legal de cada aceptación vive en contratos_aceptados (solo inserción); acuerdo_version es una copia para filtrar rápido.
-- Los compitas que ya existían quedan exentos (los contratos rigen desde ahora); los nuevos nacen con false y deben aceptar.

alter table public.compitas add column if not exists acuerdo_exento  boolean not null default false;
alter table public.compitas add column if not exists acuerdo_version text;
update public.compitas set acuerdo_exento = true where created_at < now() and acuerdo_exento = false;
