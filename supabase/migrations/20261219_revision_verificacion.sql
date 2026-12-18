-- Revisión de la verificación por partes (2026-12-19): cédula, antecedentes, redes y referencias se aprueban o se marcan «con problema» por separado.
-- Solo AGREGA una columna; nada existente cambia. Seguro de repetir.
--
-- compita_verificacion.revision: { cedula: { estado: 'aprobado' | 'problema', motivo?, nota?, por, en }, antecedentes: {...}, redes: {...}, referencias: {...} }.
-- Una parte sin entrada está pendiente. Cuando el compita sube de nuevo un documento, su entrada se borra (vuelve a pendiente).
alter table public.compita_verificacion add column if not exists revision jsonb not null default '{}'::jsonb;

notify pgrst, 'reload schema';
