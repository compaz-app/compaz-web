-- Contratos electrónicos (cliente y compita): registro de cada aceptación.
-- SOLO AGREGA: una tabla nueva y una columna nueva en usuarios; nada existente cambia. Seguro de repetir. Ejecutar completo en el SQL Editor de Supabase.
--
-- Reglas:
-- 1. Solo se INSERTA. Una aceptación no se edita ni se borra (un disparador lo impide), es la constancia legal.
-- 2. Cada versión nueva del contrato exige una aceptación nueva: se compara la versión aceptada con la vigente (lib/contratos.ts).
-- 3. Los clientes que ya existían al aplicar esta migración quedan exentos (contrato_exento = true); los nuevos nacen con false y deben aceptar.

create table if not exists public.contratos_aceptados (
  id            uuid primary key default gen_random_uuid(),
  persona_tipo  text not null check (persona_tipo in ('cliente', 'compita')),
  persona_id    uuid not null,
  version       text not null,            -- versión del contrato aceptada, por ejemplo '1.1-provisional'
  texto_hash    text not null,            -- sha256 del texto exacto que se le mostró
  texto         jsonb not null,           -- copia del texto mostrado, con el tope y los plazos ya rellenados
  anexos        jsonb not null default '{}'::jsonb,  -- Anexo de Datos y Anexo de Plan al momento de aceptar
  aceptado_en   timestamptz not null default now(),
  ip            text,
  navegador     text,
  sesion        text                       -- identificador de la sesión (lo pide la cláusula de aceptación electrónica)
);

create index if not exists contratos_aceptados_persona_idx on public.contratos_aceptados (persona_tipo, persona_id, version);

-- Solo se inserta: nada de editar ni borrar.
create or replace function public.contratos_aceptados_solo_insertar() returns trigger language plpgsql as $$
begin
  raise exception 'contratos_aceptados solo admite inserciones';
end $$;

drop trigger if exists contratos_aceptados_inmutable on public.contratos_aceptados;
create trigger contratos_aceptados_inmutable
  before update or delete on public.contratos_aceptados
  for each row execute function public.contratos_aceptados_solo_insertar();

-- Cerrada al público: solo el servidor (llave de servicio) la usa.
alter table public.contratos_aceptados enable row level security;
revoke all on public.contratos_aceptados from anon, authenticated;

-- Exención de los clientes de prueba que ya existen: los contratos rigen desde ahora.
alter table public.usuarios add column if not exists contrato_exento boolean not null default false;
update public.usuarios set contrato_exento = true where created_at < now() and contrato_exento = false;
