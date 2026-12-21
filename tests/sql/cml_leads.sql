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

\echo 'CML · 16 casos OK'
rollback;
