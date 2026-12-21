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

notify pgrst, 'reload schema';
