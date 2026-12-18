-- Invitación a la planilla para compitas que vienen del CMC (2026-12-18).
-- Una invitación puede apuntar a un compita que YA existe (alta por el CMC): la planilla completa ese perfil en vez de crear otro.
-- Solo AGREGA una columna; nada existente cambia.
alter table onboarding_tokens add column if not exists compita_id uuid references compitas(id) on delete cascade;

-- Rechazo de un compita con motivo (2026-12-18): el equipo decide no admitirlo y queda anotado quién, cuándo y por qué.
-- Solo AGREGA columnas. Un compita rechazado queda inactivo y sin verificar; si luego se verifica, se borran estos tres campos.
alter table compitas add column if not exists rechazo_motivo text;
alter table compitas add column if not exists rechazado_en timestamptz;
alter table compitas add column if not exists rechazado_por text;
