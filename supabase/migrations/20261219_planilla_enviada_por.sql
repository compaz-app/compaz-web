-- Quién envió la planilla (2026-12-19). La fecha ya está en created_at. Null = envío automático del CMC.
-- Solo AGREGA una columna.
alter table onboarding_tokens add column if not exists enviado_por text;
