-- Verificación de identidad del compita: cédula, antecedentes penales, redes, referencias y declaración jurada.
-- SOLO AGREGA una tabla y un bucket; nada existente cambia. Seguro de repetir. Ejecutar completo en el SQL Editor de Supabase.
-- Va en una tabla APARTE (no en compitas) porque compitas alimenta el perfil público: estos datos son sensibles y solo los lee el servidor.
-- Sin políticas de RLS a propósito: nadie con la clave pública puede leer ni escribir; solo el servidor (clave de servicio).

create table if not exists public.compita_verificacion (
  compita_id                uuid primary key references public.compitas(id) on delete cascade,
  cedula                    text not null,
  cedula_foto_ruta          text not null,
  antecedentes_ruta         text not null,
  redes                     jsonb not null default '{}'::jsonb,   -- { instagram, facebook, x }
  referencias               jsonb not null default '[]'::jsonb,   -- [{ nombre, telefono, cargo }]
  declaracion_version       text not null,
  declaracion_aceptada_en   timestamptz not null default now(),
  creado_en                 timestamptz not null default now()
);
-- Una cédula, una persona: evita que alguien se registre dos veces con los mismos datos.
create unique index if not exists compita_verificacion_cedula_uq on public.compita_verificacion (cedula);
alter table public.compita_verificacion enable row level security;

-- Bucket PRIVADO para la foto de la cédula y el certificado de antecedentes (nunca públicos; el panel los abre con enlace firmado de pocos minutos).
insert into storage.buckets (id, name, public)
  values ('documentos-compitas', 'documentos-compitas', false)
  on conflict (id) do nothing;
