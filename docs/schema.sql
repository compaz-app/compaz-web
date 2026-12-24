-- ══════════════════════════════════════════════════════════════════════════════
-- Compaz Platform — Schema completo de la base de datos
-- Supabase (PostgreSQL)
-- ══════════════════════════════════════════════════════════════════════════════

-- ── Extensiones ───────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: compitas
-- Venezolanas que ofrecen el servicio de cuidado.
-- ══════════════════════════════════════════════════════════════════════════════
create table compitas (
  id                uuid primary key default uuid_generate_v4(),
  nombre            text not null,
  telegram_chat_id  text unique,            -- ID del chat de Telegram del compita
  zona              text not null,          -- Estado/municipio donde opera
  estado            text not null default 'activo' check (estado in ('activo', 'inactivo')),
  verificado        boolean not null default false,  -- Solo verificadas aparecen en el mapa
  fecha_ingreso     date,
  visitas_realizadas integer not null default 0,
  rating_promedio   numeric(3,2),           -- Promedio de ratings 1-5 (actualizado al recibir cada rating)
  total_ratings     integer not null default 0,
  foto_url          text,
  descripcion       text,
  servicios         text[],                 -- Ej: ['acompañamiento', 'medicamentos', 'cocina']
  youtube_url       text,
  codigo            text unique,            -- ID Compita del CMC (COM-NNNN); NULL = anterior al CMC o demo
  created_at        timestamptz not null default now()
);
-- Integración con el CMC (migración 20261111_cmc_compitas.sql):
--   cmc_permite boolean (NULL = no gestionada), cmc_estado text, cmc_actualizado_en,
--   cmc_bienvenida_enviada_en; check codigo ~ '^COM-[0-9]{4,6}$';
--   tabla cmc_sincronizaciones (registro de fotos aplicadas o rechazadas, con antes/después).

-- El mapa y el marketplace solo muestran compitas activas y verificadas.
-- Un admin hace verificado=true para que aparezca, estado='inactivo' para ocultarla.

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: usuarios
-- Clientes registrados en el portal.
-- ══════════════════════════════════════════════════════════════════════════════
create table usuarios (
  id          uuid primary key references auth.users(id) on delete cascade,
  nombre      text not null,
  email       text not null unique,
  zona        text,                         -- Estado/municipio donde vive su familiar
  plan        text,                         -- Reservado para planes futuros
  activado    boolean not null default false, -- true solo cuando el cliente entra al portal por primera vez
  compita_id  uuid references compitas(id), -- Compita asignada (post-entrevista)
  created_at  timestamptz not null default now()
);

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: visitas
-- Registro de visitas de cuidado en tiempo real.
-- ══════════════════════════════════════════════════════════════════════════════
create table visitas (
  id          uuid primary key default uuid_generate_v4(),
  compita_id  uuid not null references compitas(id),
  usuario_id  uuid not null references usuarios(id),
  estado      text not null default 'programada'
              check (estado in ('pre_visita', 'programada', 'confirmando_inicio', 'en_curso', 'terminada')),
  fecha_programada        date,        -- Día agendado para la visita de cuidado
  hora_inicio_programada  time,        -- Hora de inicio acordada (Venezuela UTC-4)
  hora_fin_programada     time,        -- Hora de fin acordada (Venezuela UTC-4)
  inicio      timestamptz,
  fin         timestamptz,
  room_url    text,                          -- URL de la sala Daily.co para videollamada
  rating_cliente smallint check (rating_cliente between 1 and 5),  -- Calificación del cliente (1-5 estrellas)
  created_at  timestamptz not null default now(),
  confirmando_inicio_en timestamptz  -- momento en que pasó a 'confirmando_inicio'; el cron la usa para auto-confirmar a los 5 min
);

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: mensajes
-- Chat entre cliente y compita durante una visita.
-- ══════════════════════════════════════════════════════════════════════════════
create table mensajes (
  id          uuid primary key default uuid_generate_v4(),
  visit_id    uuid not null references visitas(id) on delete cascade,
  origen      text not null check (origen in ('compita', 'cliente', 'admin')),
  tipo        text not null check (tipo in ('texto', 'foto')),
  contenido   text,
  created_at  timestamptz not null default now()
);

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: action_tokens
-- Tokens de un solo uso para registrar el interés de un cliente en un compita.
-- Precursor del flujo de solicitudes. Mantener por compatibilidad.
-- ══════════════════════════════════════════════════════════════════════════════
create table action_tokens (
  id          uuid primary key default uuid_generate_v4(),
  cliente_id  uuid not null references auth.users(id),
  compita_id  uuid not null references compitas(id),
  token       text not null unique,
  usado       boolean not null default false,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

-- Rate limit: un cliente puede tener como máximo 3 tokens activos simultáneos.

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: solicitudes
-- Solicitud formal de entrevista de un cliente a un compita.
-- Reemplaza/complementa action_tokens con más contexto.
-- ══════════════════════════════════════════════════════════════════════════════
create table solicitudes (
  id               uuid primary key default uuid_generate_v4(),
  cliente_id       uuid not null references usuarios(id),
  compita_id       uuid not null references compitas(id),
  mensaje          text not null,           -- Descripción del familiar y necesidades
  estado           text not null default 'pendiente'
                   check (estado in ('pendiente', 'aceptada', 'rechazada', 'completada', 'contratada')),
  franja_horaria   text,                    -- Horario preferido del cliente (texto libre)
  token_respuesta  uuid not null unique default uuid_generate_v4(), -- Para link de respuesta en Telegram
  created_at       timestamptz not null default now(),
  respondido_at        timestamptz,            -- Cuando el compita respondió
  slot_confirmado      timestamptz,            -- Slot de entrevista aceptado
  room_url             text,                   -- URL de sala Daily.co
  seguimiento_enviado  boolean not null default false -- Email de seguimiento post-llamada enviado
);

-- Flujo:
-- 1. Cliente crea solicitud (estado=pendiente)
-- 2. Bot envía mensaje a Telegram del compita con link de aceptar/rechazar
-- 3. Compita responde → estado=aceptada|rechazada, respondido_at=now()
-- 4. Compita acepta slot → slot_confirmado=<timestamp>, room_url=<url>
-- 5. 23 min después del slot → cron envía email de seguimiento, seguimiento_enviado=true
-- 6. Cliente confirma → estado=completada

-- Columnas añadidas por ALTER (no en CREATE inicial):
-- alter table solicitudes add column if not exists mensaje_compita_reagendar text;
-- alter table solicitudes add column if not exists slot_confirmado timestamptz;
-- alter table solicitudes add column if not exists room_url text;
-- alter table solicitudes add column if not exists seguimiento_enviado boolean default false;

-- Migraciones para flujo de pago y coordinación de visita:
-- alter table solicitudes drop constraint if exists solicitudes_estado_check;
-- (ver más abajo)
-- alter table solicitudes add constraint solicitudes_estado_check check (estado in ('pendiente', 'aceptada', 'rechazada', 'completada', 'contratada'));
-- alter table visitas drop constraint if exists visitas_estado_check;
-- alter table visitas add constraint visitas_estado_check check (estado in ('pre_visita', 'programada', 'en_curso', 'terminada'));
-- alter table visitas add column if not exists fecha_programada date;
-- alter table visitas add column if not exists llamada_solicitada_at timestamptz;

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: reportes_visita
-- Indicadores de bienestar registrados por la compita al terminar cada visita.
-- ══════════════════════════════════════════════════════════════════════════════
create table reportes_visita (
  id             uuid primary key default uuid_generate_v4(),
  visita_id      uuid not null references visitas(id) on delete cascade,
  animo          smallint check (animo between 1 and 5),       -- null = N/A
  fisico         smallint check (fisico between 1 and 5),
  participacion  smallint check (participacion between 1 and 5),
  entorno        smallint check (entorno between 1 and 5),
  novedad        text,
  resumen_ia     text,                                          -- generado por Claude API
  created_at     timestamptz not null default now()
);

-- Migración (correr en Supabase SQL Editor antes del próximo deploy):
-- create table if not exists reportes_visita (
--   id             uuid primary key default uuid_generate_v4(),
--   visita_id      uuid not null references visitas(id) on delete cascade,
--   animo          smallint check (animo between 1 and 5),
--   fisico         smallint check (fisico between 1 and 5),
--   participacion  smallint check (participacion between 1 and 5),
--   entorno        smallint check (entorno between 1 and 5),
--   novedad        text,
--   resumen_ia     text,
--   created_at     timestamptz not null default now()
-- );

-- ══════════════════════════════════════════════════════════════════════════════
-- RLS (Row Level Security)
-- ══════════════════════════════════════════════════════════════════════════════

-- Habilitar RLS en todas las tablas
alter table compitas enable row level security;
alter table usuarios enable row level security;
alter table visitas enable row level security;
alter table mensajes enable row level security;
alter table action_tokens enable row level security;
alter table solicitudes enable row level security;

-- compitas: lectura pública para activas+verificadas
create policy "compitas_public_read" on compitas
  for select using (estado = 'activo' and verificado = true);

-- usuarios: solo el propio usuario ve su fila
create policy "usuarios_self" on usuarios
  for all using (auth.uid() = id);

-- visitas: cliente ve las suyas; escritura solo por service_role (las API routes usan createAdminSupabase)
create policy "visitas_cliente" on visitas
  for select using (auth.uid() = usuario_id);

-- Negar explícitamente INSERT/UPDATE/DELETE a roles autenticados (fail-closed)
create policy "visitas_no_insert" on visitas for insert to authenticated with check (false);
create policy "visitas_no_update" on visitas for update to authenticated using (false);
create policy "visitas_no_delete" on visitas for delete to authenticated using (false);

-- mensajes: acceso por visita (el cliente ve mensajes de sus visitas)
create policy "mensajes_via_visita" on mensajes
  for select using (
    exists (
      select 1 from visitas v
      where v.id = visit_id and v.usuario_id = auth.uid()
    )
  );

-- solicitudes: cliente ve las suyas
create policy "solicitudes_cliente" on solicitudes
  for select using (auth.uid() = cliente_id);

-- action_tokens: cliente ve los suyos
create policy "tokens_cliente" on action_tokens
  for select using (auth.uid() = cliente_id);

-- Nota: las operaciones de escritura admin usan la service_role key (bypassa RLS).
-- Las APIs de Next.js usan createAdminSupabase() para operaciones administrativas.

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: admin_flags
-- Flags de atención/revisión creados por admins sobre visitas, compitas o clientes.
-- ══════════════════════════════════════════════════════════════════════════════
create table admin_flags (
  id             uuid primary key default uuid_generate_v4(),
  entidad_tipo   text not null check (entidad_tipo in ('visita', 'compita', 'cliente')),
  entidad_id     text not null,
  entidad_nombre text not null default '',
  nota           text not null,
  reportado_por  text not null,
  resuelto       boolean not null default false,
  resuelto_at    timestamptz,
  created_at     timestamptz not null default now()
);

create index admin_flags_resuelto_idx on admin_flags(resuelto);
create index admin_flags_entidad_idx on admin_flags(entidad_tipo, entidad_id);

-- Solo accesible via service_role (admins desde el servidor). Sin RLS para clientes.
alter table admin_flags enable row level security;

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: compita_edit_tokens
-- Tokens de un solo uso para que compitas editen su perfil sin login.
-- ══════════════════════════════════════════════════════════════════════════════
create table if not exists compita_edit_tokens (
  id          uuid primary key default uuid_generate_v4(),
  token       text not null unique,
  compita_id  uuid not null references compitas(id) on delete cascade,
  expires_at  timestamptz not null,
  usado       boolean not null default false,
  created_at  timestamptz not null default now()
);

create index if not exists compita_edit_tokens_token_idx on compita_edit_tokens(token);
create index if not exists compita_edit_tokens_compita_id_idx on compita_edit_tokens(compita_id);

alter table compita_edit_tokens enable row level security;

-- ══════════════════════════════════════════════════════════════════════════════
-- TABLA: telegram_estados
-- Persiste el estado de conversación del bot Telegram entre cold starts.
-- chat_id puede ser un Telegram chat_id real (numérico) o una clave sintética
-- para idempotencia (ej. "alerta_sala_vacia:<solicitud_id>").
-- ══════════════════════════════════════════════════════════════════════════════
create table if not exists telegram_estados (
  chat_id              text primary key,
  registro_pendiente   boolean not null default false,
  pendiente_accion     text,
  pendiente_expira     timestamptz,
  updated_at           timestamptz not null default now()
);

alter table telegram_estados enable row level security;

-- ══════════════════════════════════════════════════════════════════════════════
-- MIGRACIÓN: Confirmación post-llamada en solicitudes
-- Correr en Supabase SQL Editor antes del próximo deploy
-- ══════════════════════════════════════════════════════════════════════════════
-- alter table solicitudes
--   add column if not exists confirmacion_llamada_enviada boolean not null default false,
--   add column if not exists confirmacion_cliente boolean default null,
--   add column if not exists confirmacion_compita boolean default null,
--   add column if not exists reagendado_slots text[] not null default '{}',
--   add column if not exists sobre_cliente text;
--
-- create index if not exists solicitudes_confirmacion_idx
--   on solicitudes(confirmacion_llamada_enviada, estado)
--   where estado = 'aceptada';

-- ══════════════════════════════════════════════════════════════════════════════
-- CAPTACIÓN (Bloque 1): personas, postulaciones, eventos
-- Definición completa en supabase/migrations/20261022_captacion.sql (no se duplica aquí).
--   personas      · identidad compartida; uuid permanente; teléfono y correo NO únicos
--   postulaciones · cada envío del formulario, con UTM, coincidencia de identidad y cola de copia a Airtable
--   eventos       · historial inmutable común a todos los módulos (solo inserción)
-- Acceso: ninguno para anon/authenticated; el servidor escribe solo mediante funciones security definer.
-- ══════════════════════════════════════════════════════════════════════════════

-- Verificación de identidad del compita (migración 20261209_verificacion_compita.sql). Tabla aparte, solo el servidor la lee (RLS sin políticas).
-- create table compita_verificacion (compita_id uuid pk -> compitas, cedula text unique, cedula_foto_ruta, antecedentes_ruta, redes jsonb, referencias jsonb, declaracion_version, declaracion_aceptada_en)
-- Bucket privado documentos-compitas: foto de la cédula y certificado de antecedentes.

-- Botón «Ayuda» del portal (migración 20261223_mensajes_ayuda.sql). Solo el servidor la lee (RLS sin políticas).
-- create table mensajes_ayuda (id uuid pk, usuario_id uuid -> usuarios, tema text, autor text ('cliente' | 'equipo'), texto text, flag_id uuid -> admin_flags, creado_en timestamptz)
