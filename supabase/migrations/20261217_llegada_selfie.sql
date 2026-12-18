-- Selfie de llegada por enlace web (2026-12-17). Solo AGREGA: una tabla de enlaces de un solo uso y dos columnas en visitas.
-- El compita toma la selfie con la cámara en vivo desde un enlace que recibe por Telegram (no se puede subir una foto vieja de la galería).
-- El cliente compara la selfie con la foto de perfil y con su casa; si responde que no, queda aquí el motivo.

create table if not exists public.llegada_tokens (
  token       text primary key,
  visita_id   uuid not null references public.visitas(id) on delete cascade,
  compita_id  uuid not null references public.compitas(id) on delete cascade,
  expires_at  timestamptz not null,
  usado       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists llegada_tokens_visita_idx on public.llegada_tokens (visita_id);

-- Igual que las demás tablas de enlaces: cerrada al navegador, solo el servidor (llave de servicio) la lee.
alter table public.llegada_tokens enable row level security;
revoke all on table public.llegada_tokens from anon, authenticated;

alter table public.visitas
  add column if not exists llegada_rechazo    text check (llegada_rechazo in ('no_compita', 'no_casa', 'no_se_ve')),
  add column if not exists llegada_rechazo_en timestamptz,
  -- Cuando el administrador comprobó la identidad tras un «no es mi compita»: el cliente ya no ve los botones de rechazo.
  add column if not exists llegada_resolucion text check (llegada_resolucion in ('identidad_confirmada'));

notify pgrst, 'reload schema';
