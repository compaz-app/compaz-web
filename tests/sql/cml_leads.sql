-- ══════════════════════════════════════════════════════════════════════════════
-- Compaz · Pruebas SQL de supabase/migrations/20261221_cml_leads.sql
--
-- Ejecutar SOLO en staging o en una base local desechable, NUNCA en producción:
--   psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f tests/sql/cml_leads.sql
-- Todo corre en una transacción que se revierte al final: no deja datos.
-- ══════════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on
begin;

-- P0 · Salvaguarda: solo en una base sin leads.
do $$
begin
  assert (select count(*) from public.leads) = 0, 'P0 la base ya tiene leads: esto no es staging. Abortado.';
end $$;

-- Datos ficticios (como postgres: el servidor no inserta directo).
insert into public.leads (codigo, nombre, telefono_e164, estado, proxima_accion, fecha_proxima)
  values ('CLI-9001', 'Familia ficticia', '+13055550142', 'Nuevo', 'Primer contacto', public.cml_hoy());

-- C1 · Un lead abierto sin próxima acción ni fecha no se puede guardar.
do $$
begin
  begin
    insert into public.leads (codigo, nombre, estado) values ('CLI-9002', 'Sin siguiente paso', 'Interesado');
    raise exception 'C1 se guardó un lead abierto sin siguiente paso';
  exception when check_violation then null;
  end;
end $$;

-- C2 · Acción sin fecha tampoco.
do $$
begin
  begin
    insert into public.leads (codigo, nombre, estado, proxima_accion) values ('CLI-9003', 'Acción sin fecha', 'Nuevo', 'Llamar');
    raise exception 'C2 se guardó una acción sin fecha';
  exception when check_violation then null;
  end;
end $$;

-- C3 · Familia válida abierta sin responsable: rechazada.
do $$
begin
  begin
    insert into public.leads (codigo, nombre, calificacion, proxima_accion, fecha_proxima)
      values ('CLI-9004', 'Sin responsable', 'Familia válida', 'Llamar', public.cml_hoy());
    raise exception 'C3 se guardó una familia válida sin responsable';
  exception when check_violation then null;
  end;
end $$;

set local role service_role;

-- C4 · Registrar contacto sin siguiente paso: rechazado.
do $$
begin
  begin
    perform public.cml_registrar_contacto('CLI-9001', 'ACT-00000000-0000-4000-8000-000000000001', 'Lucho', 'WhatsApp', 'Enviado', '', '', null);
    raise exception 'C4 se registró un contacto sin siguiente paso';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- C5 · Siguiente paso con fecha pasada: rechazado.
do $$
begin
  begin
    perform public.cml_registrar_contacto('CLI-9001', 'ACT-00000000-0000-4000-8000-000000000001', 'Lucho', 'WhatsApp', 'Enviado', '', 'Escribir', public.cml_hoy() - 1);
    raise exception 'C5 se aceptó una fecha anterior a hoy';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- C6 · Operador que no es responsable: rechazado.
do $$
begin
  begin
    perform public.cml_registrar_contacto('CLI-9001', 'ACT-00000000-0000-4000-8000-000000000001', 'Otra persona', 'WhatsApp', 'Enviado', '', 'Escribir', public.cml_hoy());
    raise exception 'C6 se aceptó un operador desconocido';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- C7 · Contacto válido: guarda actividad, pasa a Contactado, fija el siguiente paso y deja evento.
do $$
declare r record;
begin
  select * into r from public.cml_registrar_contacto('CLI-9001', 'ACT-00000000-0000-4000-8000-000000000001', 'Lucho', 'WhatsApp', 'Enviado', 'nota', 'Enviar precios', public.cml_hoy() + 2);
  assert r.repetido = false, 'C7 la primera llamada no debe ser repetida';
  select * into r from public.leads where codigo = 'CLI-9001';
  assert r.estado = 'Contactado', 'C7 el lead nuevo debe pasar a Contactado';
  assert r.ultimo_contacto = public.cml_hoy(), 'C7 último contacto = hoy';
  assert r.proxima_accion = 'Enviar precios' and r.fecha_proxima = public.cml_hoy() + 2, 'C7 siguiente paso guardado';
  assert r.revision = 2, 'C7 la revisión sube a 2';
  assert (select count(*) from public.lead_actividades) = 1, 'C7 una actividad';
  assert (select count(*) from public.eventos where entidad = 'lead' and tipo = 'contacto_registrado') = 1, 'C7 un evento';
end $$;

-- C8 · Reintento con el mismo id y los mismos datos: no duplica.
do $$
declare r record;
begin
  select * into r from public.cml_registrar_contacto('CLI-9001', 'ACT-00000000-0000-4000-8000-000000000001', 'Lucho', 'WhatsApp', 'Enviado', 'nota', 'Enviar precios', public.cml_hoy() + 2);
  assert r.repetido = true, 'C8 debe marcarse como repetido';
  assert (select count(*) from public.lead_actividades) = 1, 'C8 sin actividad duplicada';
  assert (select revision from public.leads where codigo = 'CLI-9001') = 2, 'C8 la revisión no cambia';
end $$;

-- C9 · Mismo id con otros datos: conflicto.
do $$
begin
  begin
    perform public.cml_registrar_contacto('CLI-9001', 'ACT-00000000-0000-4000-8000-000000000001', 'Juan', 'Llamada', 'Respondió', '', 'Otra cosa', public.cml_hoy());
    raise exception 'C9 se aceptó un id repetido con otros datos';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- C10 · Seguimiento con revisión vieja: rechazado (otra persona guardó antes).
do $$
begin
  begin
    perform public.cml_actualizar_seguimiento('CLI-9001', 1, 'Lucho', 'Interesado', 'Llamar', public.cml_hoy() + 1, null, 'Lucho', 'Familia válida');
    raise exception 'C10 se aceptó una revisión vieja';
  exception when invalid_parameter_value then null;
  end;
end $$;

-- C11 · Seguimiento válido: calificación, responsable y siguiente paso.
do $$
declare v bigint;
begin
  v := public.cml_actualizar_seguimiento('CLI-9001', 2, 'Lucho', 'Interesado', 'Llamar', public.cml_hoy() + 1, null, 'Lucho', 'Familia válida');
  assert v = 3, 'C11 la revisión sube a 3';
  assert (select responsable from public.leads where codigo = 'CLI-9001') = 'Lucho', 'C11 responsable guardado';
end $$;

-- C12 · Perdido sin motivo: rechazado. Con motivo: se cierra y se limpia el siguiente paso.
do $$
declare r record;
begin
  begin
    perform public.cml_actualizar_seguimiento('CLI-9001', 3, 'Lucho', 'Perdido', '', null, '', null, null);
    raise exception 'C12 se cerró como perdido sin motivo';
  exception when invalid_parameter_value then null;
  end;
  perform public.cml_actualizar_seguimiento('CLI-9001', 3, 'Lucho', 'Perdido', '', null, 'Presupuesto', null, null);
  select * into r from public.leads where codigo = 'CLI-9001';
  assert r.estado = 'Perdido' and r.motivo_perdida = 'Presupuesto' and r.fecha_proxima is null, 'C12 perdido con motivo';
end $$;

-- C13 · Cliente solo por cml_convertir.
do $$
declare r record;
begin
  begin
    perform public.cml_actualizar_seguimiento('CLI-9001', 4, 'Lucho', 'Cliente', 'x', public.cml_hoy(), null, null, null);
    raise exception 'C13 se puso Cliente sin confirmar el pago';
  exception when invalid_parameter_value then null;
  end;
  perform public.cml_convertir('CLI-9001', 'Lucho');
  select * into r from public.leads where codigo = 'CLI-9001';
  assert r.estado = 'Cliente' and r.fecha_conversion = public.cml_hoy(), 'C13 convertido con fecha';
end $$;

-- C14 · El servidor no escribe directo en las tablas.
do $$
begin
  begin
    update public.leads set nombre = 'x';
    raise exception 'C14 service_role pudo editar leads directamente';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- C15 · La bitácora no se edita.
do $$
begin
  begin
    delete from public.lead_actividades;
    raise exception 'C15 se borró la bitácora';
  exception when insufficient_privilege then null;
  end;
end $$;

-- C16 · Nadie con la llave pública lee ni ejecuta.
set local role anon;
do $$
begin
  begin
    perform 1 from public.leads limit 1;
    raise exception 'C16 anon pudo leer leads';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cml_convertir('CLI-9001', 'anon');
    raise exception 'C16 anon pudo ejecutar cml_convertir';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ── Interruptor, disparadores y copia desde la hoja ───────────────────────────

-- Personas y postulaciones ficticias (como postgres).
create temp table prueba_ids (clave text primary key, id uuid) on commit drop;
insert into public.personas (nombre, telefono_e164, email_norm) values ('Familia uno', '+13055550101', 'uno@example.invalid');
insert into prueba_ids select 'p1', id from public.personas where email_norm = 'uno@example.invalid';
insert into public.personas (nombre, telefono_e164, email_norm) values ('Familia dos', '+13055550102', 'dos@example.invalid');
insert into prueba_ids select 'p2', id from public.personas where email_norm = 'dos@example.invalid';

create or replace function pg_temp.postular(p_persona uuid, p_tipo text, p_nombre text, p_clasificacion text default 'pendiente') returns uuid
language plpgsql as $$
declare v uuid;
begin
  insert into public.postulaciones (persona_id, tipo, clasificacion, coincidencia, fuente, nombre_declarado, telefono_declarado, email_declarado,
                                    ubicacion_declarada, clave_idempotencia, utm_source, utm_medium, utm_campaign)
    values (p_persona, p_tipo, p_clasificacion, 'nueva', 'home', p_nombre, '+1 305 555 0101', '', 'Ciudad ficticia', gen_random_uuid(),
            'meta', 'paid_social', 'campana-ficticia')
    returning id into v;
  return v;
end $$;

-- C17 · Con el interruptor apagado (como queda al migrar) una familia de la web NO crea lead.
do $$
declare v uuid;
begin
  assert public.cml_supabase_activo() = false, 'C17 el interruptor debe nacer apagado';
  v := pg_temp.postular((select id from prueba_ids where clave = 'p1'), 'familia', 'Familia uno');
  assert not exists (select 1 from public.leads where postulacion_id = v), 'C17 se creó un lead con el interruptor apagado';
end $$;

-- C18 · El interruptor solo se cambia con la función, que deja evento.
do $$
begin
  assert public.cml_cambiar_interruptor(true, 'prueba@example.invalid') = true, 'C18 no se encendió';
  assert public.cml_supabase_activo(), 'C18 no quedó encendido';
  assert exists (select 1 from public.eventos where tipo = 'cml_supabase_encendido'), 'C18 sin evento';
end $$;

-- C19 · Encendido: una familia de la web crea su lead Nuevo, con primer contacto para hoy y la campaña.
do $$
declare v uuid; l public.leads%rowtype;
begin
  v := pg_temp.postular((select id from prueba_ids where clave = 'p2'), 'familia', 'Familia dos');
  select * into l from public.leads where postulacion_id = v;
  assert found, 'C19 no se creó el lead';
  assert l.estado = 'Nuevo' and l.proxima_accion = 'Primer contacto' and l.fecha_proxima = public.cml_hoy(), 'C19 siguiente paso incorrecto';
  assert l.email = 'dos@example.invalid' and l.telefono_e164 = '+13055550102' and l.campana = 'campana-ficticia', 'C19 datos incorrectos';
  assert l.codigo ~ '^CLI-1[0-9]{3}$', 'C19 el código debe salir de la secuencia (desde CLI-1000)';
end $$;

-- C20 · Compitas y postulaciones repetidas no crean lead; una segunda inscripción con lead abierto tampoco.
do $$
declare v1 uuid; v2 uuid; v3 uuid;
begin
  v1 := pg_temp.postular((select id from prueba_ids where clave = 'p1'), 'compita', 'Aspirante');
  v2 := pg_temp.postular((select id from prueba_ids where clave = 'p1'), 'familia', 'Familia uno', 'repetida');
  v3 := pg_temp.postular((select id from prueba_ids where clave = 'p2'), 'familia', 'Familia dos otra vez');
  assert not exists (select 1 from public.leads where postulacion_id in (v1, v2, v3)), 'C20 se creó un lead que no tocaba';
  assert exists (select 1 from public.eventos where entidad_id = v3 and tipo = 'lead_ya_abierto'), 'C20 sin evento de lead ya abierto';
end $$;

-- C21 · Si el lead no se puede crear, la inscripción se guarda igual y queda un evento (la familia sigue llegando a la hoja).
alter table public.leads add constraint prueba_falla_forzada check (nombre <> 'Falla forzada') not valid;
do $$
declare v uuid;
begin
  insert into public.personas (nombre, telefono_e164) values ('Falla forzada', '+13055550103');
  v := pg_temp.postular((select id from public.personas where telefono_e164 = '+13055550103'), 'familia', 'Falla forzada');
  assert exists (select 1 from public.postulaciones where id = v), 'C21 la inscripción no se guardó';
  assert not exists (select 1 from public.leads where postulacion_id = v), 'C21 no debía haber lead';
  assert exists (select 1 from public.eventos where entidad_id = v and tipo = 'lead_no_creado'), 'C21 sin evento de fallo';
end $$;
alter table public.leads drop constraint prueba_falla_forzada;

-- C22 · Un pago simulado no convierte; uno real del mismo correo sí, con fecha y usuario.
do $$
declare u uuid; l public.leads%rowtype;
begin
  insert into public.usuarios (email) values ('Dos@Example.invalid') returning id into u;
  insert into public.pagos_plan (usuario_id, estado, referencia) values (u, 'activo', 'pago simulado');
  assert (select estado from public.leads where email = 'dos@example.invalid') = 'Nuevo', 'C22 un pago simulado convirtió el lead';
  insert into public.pagos_plan (usuario_id, estado, referencia) values (u, 'activo', 'transferencia');
  select * into l from public.leads where email = 'dos@example.invalid';
  assert l.estado = 'Cliente' and l.usuario_id = u and l.fecha_conversion = public.cml_hoy() and l.fecha_proxima is null, 'C22 el pago no convirtió';
  assert exists (select 1 from public.eventos where entidad_id = l.id and tipo = 'convertido_por_pago'), 'C22 sin evento';
end $$;

-- C23 · Con el interruptor apagado, un pago no toca los leads.
do $$
declare u uuid;
begin
  perform public.cml_cambiar_interruptor(false, 'prueba@example.invalid');
  insert into public.leads (codigo, nombre, email, estado, proxima_accion, fecha_proxima)
    values ('CLI-9050', 'Familia tres', 'tres@example.invalid', 'Interesado', 'Llamar', public.cml_hoy());
  insert into public.usuarios (email) values ('tres@example.invalid') returning id into u;
  insert into public.pagos_plan (usuario_id, estado, referencia) values (u, 'activo', 'transferencia');
  assert (select estado from public.leads where codigo = 'CLI-9050') = 'Interesado', 'C23 convirtió con el interruptor apagado';
end $$;

-- C24 · Copia desde la hoja: idempotente y con las mismas reglas que el resto.
do $$
begin
  assert public.cml_importar_lead('{"codigo":"CLI-0007","nombre":"Familia de la hoja","telefono_e164":"+584125550107","estado":"Contactado","proxima_accion":"Llamar","fecha_proxima":"2026-12-01","ingreso":"2026-11-01","responsable":"Lucho","calificacion":"Familia válida"}'::jsonb) = 'importado', 'C24 no importó';
  assert public.cml_importar_lead('{"codigo":"CLI-0007","nombre":"Otra cosa","estado":"Nuevo","proxima_accion":"x","fecha_proxima":"2026-12-02"}'::jsonb) = 'existente', 'C24 no es idempotente';
  assert (select nombre from public.leads where codigo = 'CLI-0007') = 'Familia de la hoja', 'C24 la segunda pasada pisó el lead';
  assert (select ingreso_en::date from public.leads where codigo = 'CLI-0007') = '2026-11-01', 'C24 fecha de ingreso';
  begin
    perform public.cml_importar_lead('{"codigo":"CLI-0008","nombre":"Perdido sin motivo","estado":"Perdido"}'::jsonb);
    raise exception 'C24 se importó un Perdido sin motivo';
  exception when check_violation then null;
  end;
end $$;

-- C25 · Historial copiado: idempotente y luego inmutable.
do $$
declare id_act text := 'ACT-00000000-0000-4000-8000-000000000007';
begin
  assert public.cml_importar_actividad('CLI-0007', id_act, '2026-11-02T14:00:00Z', 'WhatsApp', 'Lucho', 'Enviado', 'Primer mensaje') = 'importado', 'C25 no importó';
  assert public.cml_importar_actividad('CLI-0007', id_act, '2026-11-02T14:00:00Z', 'WhatsApp', 'Lucho', 'Enviado', 'Primer mensaje') = 'existente', 'C25 no es idempotente';
  begin
    update public.lead_actividades set nota = 'cambiada' where id = id_act;
    raise exception 'C25 se editó una actividad importada';
  exception when insufficient_privilege then null;
  end;
end $$;

-- C26 · Nadie con la llave pública lee el interruptor ni lo cambia; el servidor solo lo lee.
set local role anon;
do $$
begin
  begin
    perform 1 from public.cml_interruptores;
    raise exception 'C26 anon leyó el interruptor';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.cml_cambiar_interruptor(true, 'anon');
    raise exception 'C26 anon cambió el interruptor';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set local role service_role;
do $$
begin
  perform 1 from public.cml_interruptores;
  begin
    update public.cml_interruptores set activo = true;
    raise exception 'C26 el servidor cambió el interruptor sin la función';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

\echo 'CML · 26 casos OK'
rollback;
