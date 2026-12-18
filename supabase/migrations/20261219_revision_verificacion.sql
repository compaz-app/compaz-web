-- Revisión de la verificación por partes (2026-12-19): cédula, antecedentes, redes y referencias se aprueban o se marcan «con problema» por separado.
-- Solo AGREGA una columna y una tabla; nada existente cambia. Seguro de repetir.
--
-- compita_verificacion.revision: { cedula: { estado: 'aprobado' | 'problema', motivo?, nota?, por, en }, antecedentes: {...}, redes: {...}, referencias: {...} }.
-- Una parte sin entrada está pendiente. Cuando el compita sube de nuevo un documento, su entrada se borra (vuelve a pendiente).
alter table public.compita_verificacion add column if not exists revision jsonb not null default '{}'::jsonb;

-- Enlace de un solo uso para volver a subir UN documento (cédula o antecedentes) cuando el equipo marcó un problema.
-- Cerrada al navegador igual que las demás tablas de enlaces: solo el servidor (llave de servicio) la lee.
create table if not exists public.reenvio_documento_tokens (
  token       text primary key,
  compita_id  uuid not null references public.compitas(id) on delete cascade,
  documento   text not null check (documento in ('cedula', 'antecedentes')),
  expires_at  timestamptz not null,
  usado       boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists reenvio_documento_tokens_compita_idx on public.reenvio_documento_tokens (compita_id, documento);
alter table public.reenvio_documento_tokens enable row level security;
revoke all on table public.reenvio_documento_tokens from anon, authenticated;

notify pgrst, 'reload schema';
