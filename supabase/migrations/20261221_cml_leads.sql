-- ══════════════════════════════════════════════════════════════════════════════
-- Compaz · CML en Supabase · Paso 1: leads de familias y su historial
--
-- Estado: BORRADOR. NO aplicar en producción sin autorización expresa de Luis.
-- Probar antes en staging (local y producción comparten base).
--
-- Qué hace (solo AGREGA; no cambia ni borra nada existente):
--   · lead_responsables: quién puede llevar un lead (hoy Lucho y Juan).
--   · leads: una fila por familia, con el mismo contrato que la hoja 02
--     (código CLI-0000, estado, calificación, responsable, próxima acción).
--   · lead_actividades: bitácora de contactos (igual que «CML · Historial»).
--   · Funciones que usa el servidor (solo service_role) para escribir.
--   · Interruptor cml_supabase (apagado), copia única desde la hoja, disparadores postulación → lead y
--     pago → Cliente (inactivos mientras el interruptor esté apagado).
--
-- Reglas que la base hace cumplir (no dependen de la pantalla):
--   · Un lead abierto (no Cliente ni Perdido) SIEMPRE tiene próxima acción y fecha.
--   · Un lead «Familia válida» abierto SIEMPRE tiene responsable.
--   · Perdido exige motivo; Cliente exige fecha de conversión.
--   · Registrar un contacto en un lead abierto exige el siguiente paso con fecha
--     de hoy en adelante (hora de Nueva York, la misma que usa el panel).
--   · Cada cambio de seguimiento comprueba la revisión: si otra persona cambió
--     el lead desde que se abrió la ficha, se rechaza en vez de pisarlo.
--
-- Seguridad: RLS activa sin políticas. Nadie lee ni escribe con la llave pública;
-- el servidor lee con service_role y escribe solo por las funciones de abajo.
-- ══════════════════════════════════════════════════════════════════════════════

-- ── Responsables ──────────────────────────────────────────────────────────────

create table public.lead_responsables (
  nombre  text primary key check (char_length(btrim(nombre)) between 1 and 40),
  activo  boolean not null default true,
  orden   smallint not null default 0
);

insert into public.lead_responsables (nombre, orden) values ('Lucho', 1), ('Juan', 2);

-- ── Leads ─────────────────────────────────────────────────────────────────────

create sequence public.leads_codigo_seq start with 1000;

create table public.leads (
  id                uuid primary key default gen_random_uuid(),
  codigo            text not null unique default ('CLI-' || lpad(nextval('public.leads_codigo_seq')::text, 4, '0'))
                      check (codigo ~ '^CLI-[0-9]{4,12}$'),
  persona_id        uuid references public.personas(id),
  postulacion_id    uuid unique references public.postulaciones(id),
  usuario_id        uuid unique references public.usuarios(id),

  nombre            text not null check (char_length(nombre) between 1 and 100),
  telefono_e164     text check (telefono_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  telefono_declarado text check (char_length(telefono_declarado) <= 30),
  email             text check (char_length(email) <= 100),
  ubicacion         text not null default '' check (char_length(ubicacion) <= 100),
  pais              text not null default '' check (char_length(pais) <= 60),
  beneficiario      text not null default '' check (char_length(beneficiario) <= 100),
  parentesco        text not null default '' check (char_length(parentesco) <= 60),
  necesidad         text not null default '' check (char_length(necesidad) <= 500),
  observaciones     text not null default '' check (char_length(observaciones) <= 1000),

  origen            text not null default '' check (char_length(origen) <= 100),
  medio             text not null default '' check (char_length(medio) <= 100),
  campana           text not null default '' check (char_length(campana) <= 100),

  estado            text not null default 'Nuevo'
                      check (estado in ('Nuevo', 'Contactado', 'Interesado', 'Cliente', 'Perdido')),
  calificacion      text not null default ''
                      check (calificacion in ('', 'Familia válida', 'Aspirante Compita', 'Prueba', 'No calificado', 'Duplicado')),
  responsable       text references public.lead_responsables(nombre),
  proxima_accion    text not null default '' check (char_length(proxima_accion) <= 500),
  fecha_proxima     date,
  motivo_perdida    text check (char_length(motivo_perdida) <= 200),
  ultimo_contacto   date,
  fecha_conversion  date,

  ingreso_en        timestamptz not null default now(),
  actualizado_en    timestamptz not null default now(),
  revision          bigint not null default 1,

  -- Acción y fecha van juntas.
  constraint leads_accion_con_fecha check ((btrim(proxima_accion) = '') = (fecha_proxima is null)),
  -- Ningún lead abierto se queda sin siguiente paso.
  constraint leads_abierto_con_siguiente_paso check (estado in ('Cliente', 'Perdido') or fecha_proxima is not null),
  -- Una familia válida abierta siempre tiene a alguien a cargo.
  constraint leads_valido_con_responsable check (estado in ('Cliente', 'Perdido') or calificacion <> 'Familia válida' or responsable is not null),
  constraint leads_perdido_con_motivo check (estado <> 'Perdido' or char_length(btrim(coalesce(motivo_perdida, ''))) > 0),
  constraint leads_cliente_con_fecha check (estado <> 'Cliente' or fecha_conversion is not null)
);

comment on table public.leads is 'CML · Familias. Reemplaza a la hoja 02 como fuente del panel cuando CML_FUENTE=supabase. Escritura solo por funciones cml_*.';

create index leads_bandeja_idx on public.leads (estado, fecha_proxima);
create index leads_persona_idx on public.leads (persona_id);
create index leads_telefono_idx on public.leads (telefono_e164);

-- ── Bitácora de contactos ─────────────────────────────────────────────────────

create table public.lead_actividades (
  id          text primary key check (id ~ '^ACT-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  lead_id     uuid not null references public.leads(id),
  fecha_hora  timestamptz not null default now(),
  canal       text not null check (canal in ('WhatsApp', 'Llamada', 'Email', 'Otro')),
  operador    text not null references public.lead_responsables(nombre),
  resultado   text not null check (resultado in ('Enviado', 'Respondió', 'Sin respuesta', 'Interesado', 'No interesado', 'Otro')),
  nota        text not null default '' check (char_length(nota) <= 500),
  huella      text not null check (char_length(huella) <= 200)
);

create index lead_actividades_lead_idx on public.lead_actividades (lead_id, fecha_hora desc);

-- La bitácora no se edita ni se borra.
create or replace function public.lead_actividades_inmutables() returns trigger
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception 'La bitácora de contactos no se modifica ni se borra' using errcode = '42501';
end $$;

create trigger lead_actividades_inmutables before update or delete on public.lead_actividades
  for each row execute function public.lead_actividades_inmutables();

-- ── Permisos ──────────────────────────────────────────────────────────────────

alter table public.lead_responsables enable row level security;
alter table public.leads             enable row level security;
alter table public.lead_actividades  enable row level security;

revoke all on public.lead_responsables, public.leads, public.lead_actividades from public, anon, authenticated, service_role;
grant select on public.lead_responsables, public.leads, public.lead_actividades to service_role;
revoke all on sequence public.leads_codigo_seq from public, anon, authenticated;

-- ── Utilidades internas ───────────────────────────────────────────────────────

create or replace function public.cml_hoy() returns date
language sql stable set search_path = public, pg_temp as $$
  select (now() at time zone 'America/New_York')::date
$$;

create or replace function public.cml_error(p_mensaje text) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  raise exception '%', p_mensaje using errcode = '22023';
end $$;

-- ── Registrar un contacto (atómico e idempotente) ─────────────────────────────
-- Mismo contrato que «registrarContacto» del puente: el id de actividad lo pone
-- el servidor (ACT-uuid); repetir la llamada con el mismo id y los mismos datos
-- devuelve repetido = true sin duplicar; con otros datos es un conflicto.

create or replace function public.cml_registrar_contacto(
  p_codigo text, p_id_actividad text, p_operador text, p_canal text, p_resultado text,
  p_nota text, p_proxima_accion text, p_fecha_proxima date
) returns table (id_actividad text, repetido boolean)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_lead   public.leads%rowtype;
  v_huella text := md5(concat_ws('|', p_codigo, p_operador, p_canal, p_resultado, coalesce(p_nota, ''),
                                 coalesce(p_proxima_accion, ''), coalesce(p_fecha_proxima::text, '')));
  v_previa public.lead_actividades%rowtype;
  v_abierto boolean;
begin
  select * into v_previa from public.lead_actividades where id = p_id_actividad;
  if found then
    if v_previa.huella <> v_huella then perform public.cml_error('Conflicto de actividad'); end if;
    return query select p_id_actividad, true;
    return;
  end if;

  select * into v_lead from public.leads where codigo = p_codigo for update;
  if not found then perform public.cml_error('Lead no encontrado'); end if;
  if not exists (select 1 from public.lead_responsables where nombre = p_operador and activo) then
    perform public.cml_error('Operador no válido');
  end if;

  v_abierto := v_lead.estado not in ('Cliente', 'Perdido');
  if v_abierto then
    if coalesce(btrim(p_proxima_accion), '') = '' or p_fecha_proxima is null then
      perform public.cml_error('Indica el siguiente paso y su fecha');
    end if;
    if p_fecha_proxima < public.cml_hoy() then
      perform public.cml_error('La fecha del siguiente paso no puede ser anterior a hoy');
    end if;
  end if;

  insert into public.lead_actividades (id, lead_id, canal, operador, resultado, nota, huella)
    values (p_id_actividad, v_lead.id, p_canal, p_operador, p_resultado, left(coalesce(btrim(p_nota), ''), 500), v_huella);

  update public.leads set
      ultimo_contacto = public.cml_hoy(),
      estado          = case when estado = 'Nuevo' then 'Contactado' else estado end,
      proxima_accion  = case when v_abierto then left(btrim(p_proxima_accion), 500) else proxima_accion end,
      fecha_proxima   = case when v_abierto then p_fecha_proxima else fecha_proxima end,
      revision        = revision + 1,
      actualizado_en  = now()
    where id = v_lead.id;

  insert into public.eventos (modulo, entidad, entidad_id, tipo, actor, datos)
    values ('comercial', 'lead', v_lead.id, 'contacto_registrado', left(p_operador, 120),
            jsonb_build_object('canal', p_canal, 'resultado', p_resultado, 'fecha_proxima', p_fecha_proxima));

  return query select p_id_actividad, false;
end $$;

-- ── Guardar seguimiento: estado, próxima acción, responsable, calificación ────
-- p_revision es la que vio la ficha; si cambió, se rechaza (otra persona guardó antes).
-- Cliente no se pone aquí: va por cml_convertir con el pago confirmado.

create or replace function public.cml_actualizar_seguimiento(
  p_codigo text, p_revision bigint, p_actor text, p_estado text, p_proxima_accion text,
  p_fecha_proxima date, p_motivo_perdida text, p_responsable text, p_calificacion text
) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_lead public.leads%rowtype;
  v_cambia_fecha boolean;
begin
  select * into v_lead from public.leads where codigo = p_codigo for update;
  if not found then perform public.cml_error('Lead no encontrado'); end if;
  if v_lead.revision <> p_revision then perform public.cml_error('El lead cambió desde que lo abriste'); end if;
  if p_estado = 'Cliente' then perform public.cml_error('«Cliente» exige confirmar el primer pago'); end if;

  if p_estado = 'Perdido' then
    if coalesce(btrim(p_motivo_perdida), '') = '' then perform public.cml_error('Indica el motivo de pérdida'); end if;
  else
    if coalesce(btrim(p_proxima_accion), '') = '' or p_fecha_proxima is null then
      perform public.cml_error('Indica la próxima acción y su fecha');
    end if;
    v_cambia_fecha := p_fecha_proxima is distinct from v_lead.fecha_proxima
                      or btrim(p_proxima_accion) is distinct from v_lead.proxima_accion;
    if v_cambia_fecha and p_fecha_proxima < public.cml_hoy() then
      perform public.cml_error('La fecha de la próxima acción no puede ser anterior a hoy');
    end if;
  end if;

  update public.leads set
      estado         = p_estado,
      proxima_accion = case when p_estado = 'Perdido' then '' else left(btrim(p_proxima_accion), 500) end,
      fecha_proxima  = case when p_estado = 'Perdido' then null else p_fecha_proxima end,
      motivo_perdida = case when p_estado = 'Perdido' then left(btrim(p_motivo_perdida), 200) else null end,
      responsable    = case when p_responsable is null then responsable when p_responsable = '' then null else p_responsable end,
      calificacion   = coalesce(p_calificacion, calificacion),
      revision       = revision + 1,
      actualizado_en = now()
    where id = v_lead.id;

  insert into public.eventos (modulo, entidad, entidad_id, tipo, actor, datos)
    values ('comercial', 'lead', v_lead.id, 'seguimiento_actualizado', left(coalesce(nullif(btrim(p_actor), ''), 'panel'), 120),
            jsonb_build_object('estado_anterior', v_lead.estado, 'estado', p_estado, 'fecha_proxima', p_fecha_proxima,
                               'responsable', p_responsable, 'calificacion', p_calificacion));

  return v_lead.revision + 1;
end $$;

-- ── Convertir en cliente (primer pago confirmado) ─────────────────────────────

create or replace function public.cml_convertir(p_codigo text, p_actor text) returns bigint
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_lead public.leads%rowtype;
begin
  select * into v_lead from public.leads where codigo = p_codigo for update;
  if not found then perform public.cml_error('Lead no encontrado'); end if;
  if v_lead.estado = 'Cliente' then return v_lead.revision; end if;

  update public.leads set
      estado           = 'Cliente',
      fecha_conversion = coalesce(fecha_conversion, public.cml_hoy()),
      proxima_accion   = '',
      fecha_proxima    = null,
      revision         = revision + 1,
      actualizado_en   = now()
    where id = v_lead.id;

  insert into public.eventos (modulo, entidad, entidad_id, tipo, actor, datos)
    values ('comercial', 'lead', v_lead.id, 'convertido_en_cliente', left(coalesce(nullif(btrim(p_actor), ''), 'panel'), 120),
            jsonb_build_object('estado_anterior', v_lead.estado));
  return v_lead.revision + 1;
end $$;

-- ══════════════════════════════════════════════════════════════════════════════
-- Paso de cambio (cutover): UN solo interruptor en la base, apagado al crear.
--   cml_supabase = false → todo sigue como hoy: el panel lee la hoja, las familias de la web llegan a la hoja 02
--                          por la sincronización del CMC, y nada de lo de abajo actúa.
--   cml_supabase = true  → el panel lee Supabase, cada familia nueva de la web crea su lead aquí (y el CMC deja de
--                          recibir las familias que ya tienen lead), y un pago en el portal marca el lead como Cliente.
-- Volver atrás = poner false. Las familias que entraron mientras estuvo encendido vuelven a llegar a la hoja 02 en la
-- siguiente sincronización del CMC, porque el CMC no las había recibido. Ver docs/cml/cambio-a-supabase.md.
-- ══════════════════════════════════════════════════════════════════════════════

create table public.cml_interruptores (
  clave        text primary key check (clave in ('cml_supabase')),
  activo       boolean not null default false,
  cambiado_en  timestamptz not null default now(),
  cambiado_por text not null default 'migracion' check (char_length(cambiado_por) <= 120)
);
insert into public.cml_interruptores (clave, activo) values ('cml_supabase', false);
alter table public.cml_interruptores enable row level security;
revoke all on public.cml_interruptores from public, anon, authenticated, service_role;
grant select on public.cml_interruptores to service_role;

create or replace function public.cml_supabase_activo() returns boolean
language sql stable set search_path = public, pg_temp as $$
  select coalesce((select activo from public.cml_interruptores where clave = 'cml_supabase'), false)
$$;

-- Cambiar el interruptor (solo service_role; deja evento). p_actor = correo de quien lo cambia.
create or replace function public.cml_cambiar_interruptor(p_activo boolean, p_actor text) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if coalesce(btrim(p_actor), '') = '' then perform public.cml_error('Falta quién hace el cambio'); end if;
  update public.cml_interruptores set activo = p_activo, cambiado_en = now(), cambiado_por = left(p_actor, 120) where clave = 'cml_supabase';
  insert into public.eventos (modulo, entidad, entidad_id, tipo, actor, datos)
    values ('comercial', 'cml', '00000000-0000-0000-0000-000000000000', case when p_activo then 'cml_supabase_encendido' else 'cml_supabase_apagado' end,
            left(p_actor, 120), '{}'::jsonb);
  return p_activo;
end $$;

-- ── Copia única desde la hoja 02 ──────────────────────────────────────────────
-- La prepara lib/cml-importar.ts (normaliza teléfonos, rellena el siguiente paso que falte y avisa de lo que no
-- encaja). Idempotente: un código CLI- que ya existe no se toca y devuelve 'existente'.

create or replace function public.cml_importar_lead(p jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id uuid;
begin
  if exists (select 1 from public.leads where codigo = p->>'codigo') then return 'existente'; end if;
  insert into public.leads (
    codigo, nombre, telefono_e164, telefono_declarado, email, ubicacion, pais, beneficiario, parentesco, necesidad, observaciones,
    origen, medio, campana, estado, calificacion, responsable, proxima_accion, fecha_proxima, motivo_perdida,
    ultimo_contacto, fecha_conversion, ingreso_en
  ) values (
    p->>'codigo', p->>'nombre', nullif(p->>'telefono_e164', ''), nullif(p->>'telefono_declarado', ''), nullif(p->>'email', ''),
    coalesce(p->>'ubicacion', ''), coalesce(p->>'pais', ''), coalesce(p->>'beneficiario', ''), coalesce(p->>'parentesco', ''),
    coalesce(p->>'necesidad', ''), coalesce(p->>'observaciones', ''),
    coalesce(p->>'origen', ''), coalesce(p->>'medio', ''), coalesce(p->>'campana', ''),
    p->>'estado', coalesce(p->>'calificacion', ''), nullif(p->>'responsable', ''), coalesce(p->>'proxima_accion', ''),
    nullif(p->>'fecha_proxima', '')::date, nullif(p->>'motivo_perdida', ''),
    nullif(p->>'ultimo_contacto', '')::date, nullif(p->>'fecha_conversion', '')::date,
    coalesce(nullif(p->>'ingreso', '')::date::timestamp at time zone 'America/New_York', now())
  ) returning id into v_id;
  insert into public.eventos (modulo, entidad, entidad_id, tipo, actor, datos)
    values ('comercial', 'lead', v_id, 'importado_de_la_hoja', 'importacion', jsonb_build_object('codigo', p->>'codigo'));
  return 'importado';
end $$;

create or replace function public.cml_importar_actividad(
  p_codigo text, p_id text, p_fecha_hora timestamptz, p_canal text, p_operador text, p_resultado text, p_nota text
) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_lead uuid;
begin
  if exists (select 1 from public.lead_actividades where id = p_id) then return 'existente'; end if;
  select id into v_lead from public.leads where codigo = p_codigo;
  if v_lead is null then perform public.cml_error('Lead no encontrado'); end if;
  insert into public.lead_actividades (id, lead_id, fecha_hora, canal, operador, resultado, nota, huella)
    values (p_id, v_lead, p_fecha_hora, p_canal, p_operador, p_resultado, left(coalesce(p_nota, ''), 500), 'importado');
  return 'importado';
end $$;

-- Los códigos nuevos siguen después del mayor importado (la secuencia empieza en 1000; la hoja va por CLI-00xx).

-- ── Familia nueva de la web → lead, sin pasar por la hoja ─────────────────────
-- Corre dentro de registrar_postulacion. NUNCA hace fallar la postulación: si no puede crear el lead, deja un evento
-- y la familia sigue llegando a la hoja 02 por el CMC (lib/cmc.ts solo deja de enviar las familias que YA tienen lead).

create or replace function public.cml_lead_desde_postulacion() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_persona public.personas%rowtype;
begin
  -- Las importaciones masivas desde Airtable ya están en la hoja: no crean lead.
  if new.tipo <> 'familia' or new.clasificacion = 'repetida' or new.fuente = 'importacion_airtable' or not public.cml_supabase_activo() then return new; end if;
  begin
    select * into v_persona from public.personas where id = new.persona_id;
    if exists (select 1 from public.leads where persona_id = new.persona_id and estado not in ('Cliente', 'Perdido')) then
      insert into public.eventos (modulo, entidad, entidad_id, tipo, datos)
        values ('comercial', 'postulacion', new.id, 'lead_ya_abierto', '{}'::jsonb);
      return new;
    end if;
    insert into public.leads (persona_id, postulacion_id, nombre, telefono_e164, telefono_declarado, email, ubicacion,
                              origen, medio, campana, estado, proxima_accion, fecha_proxima, ingreso_en)
      values (new.persona_id, new.id, left(coalesce(nullif(btrim(new.nombre_declarado), ''), v_persona.nombre), 100),
              v_persona.telefono_e164, left(new.telefono_declarado, 30), coalesce(v_persona.email_norm, nullif(new.email_declarado, '')),
              left(coalesce(new.ubicacion_declarada, ''), 100),
              coalesce(new.utm_source, ''), coalesce(new.utm_medium, ''), coalesce(new.utm_campaign, ''),
              'Nuevo', 'Primer contacto', public.cml_hoy(), new.recibida_en);
  exception when others then
    insert into public.eventos (modulo, entidad, entidad_id, tipo, datos)
      values ('comercial', 'postulacion', new.id, 'lead_no_creado', jsonb_build_object('error', left(sqlerrm, 200)));
  end;
  return new;
end $$;

create trigger cml_lead_desde_postulacion after insert on public.postulaciones
  for each row execute function public.cml_lead_desde_postulacion();

-- ── Pago en el portal → lead Cliente ──────────────────────────────────────────
-- Un pago activo de un usuario cuyo correo coincide con un lead abierto convierte el lead. Se ignoran los pagos
-- simulados (PAGO_SIMULADO en pruebas). Nunca hace fallar el pago.

create or replace function public.cml_lead_desde_pago() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare v_email text; v_lead public.leads%rowtype;
begin
  if new.estado <> 'activo' or coalesce(new.referencia, '') ilike '%simulad%' or not public.cml_supabase_activo() then return new; end if;
  begin
    select lower(btrim(email)) into v_email from public.usuarios where id = new.usuario_id;
    if v_email is null or v_email = '' then return new; end if;
    if exists (select 1 from public.leads where usuario_id = new.usuario_id) then return new; end if;
    select * into v_lead from public.leads where lower(email) = v_email and estado <> 'Cliente'
      order by ingreso_en desc limit 1 for update;
    if not found then return new; end if;
    update public.leads set estado = 'Cliente', usuario_id = new.usuario_id, fecha_conversion = coalesce(fecha_conversion, public.cml_hoy()),
                            proxima_accion = '', fecha_proxima = null, motivo_perdida = null, revision = revision + 1, actualizado_en = now()
      where id = v_lead.id;
    insert into public.eventos (modulo, entidad, entidad_id, tipo, datos)
      values ('comercial', 'lead', v_lead.id, 'convertido_por_pago', jsonb_build_object('pago_id', new.id, 'estado_anterior', v_lead.estado));
  exception when others then
    insert into public.eventos (modulo, entidad, entidad_id, tipo, datos)
      values ('comercial', 'pago', new.id, 'lead_no_convertido', jsonb_build_object('error', left(sqlerrm, 200)));
  end;
  return new;
end $$;

create trigger cml_lead_desde_pago after insert on public.pagos_plan
  for each row execute function public.cml_lead_desde_pago();

-- ── Ejecución solo para el servidor ───────────────────────────────────────────

revoke all on function public.cml_hoy() from public, anon, authenticated;
revoke all on function public.cml_error(text) from public, anon, authenticated;
revoke all on function public.lead_actividades_inmutables() from public, anon, authenticated;
revoke all on function public.cml_registrar_contacto(text, text, text, text, text, text, text, date) from public, anon, authenticated;
revoke all on function public.cml_actualizar_seguimiento(text, bigint, text, text, text, date, text, text, text) from public, anon, authenticated;
revoke all on function public.cml_convertir(text, text) from public, anon, authenticated;
grant execute on function public.cml_registrar_contacto(text, text, text, text, text, text, text, date) to service_role;
grant execute on function public.cml_actualizar_seguimiento(text, bigint, text, text, text, date, text, text, text) to service_role;
grant execute on function public.cml_convertir(text, text) to service_role;
revoke all on function public.cml_supabase_activo() from public, anon, authenticated;
revoke all on function public.cml_cambiar_interruptor(boolean, text) from public, anon, authenticated;
revoke all on function public.cml_importar_lead(jsonb) from public, anon, authenticated;
revoke all on function public.cml_importar_actividad(text, text, timestamptz, text, text, text, text) from public, anon, authenticated;
revoke all on function public.cml_lead_desde_postulacion() from public, anon, authenticated;
revoke all on function public.cml_lead_desde_pago() from public, anon, authenticated;
grant execute on function public.cml_supabase_activo() to service_role;
grant execute on function public.cml_cambiar_interruptor(boolean, text) to service_role;
grant execute on function public.cml_importar_lead(jsonb) to service_role;
grant execute on function public.cml_importar_actividad(text, text, timestamptz, text, text, text, text) to service_role;

notify pgrst, 'reload schema';
