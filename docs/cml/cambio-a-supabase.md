# CML · Familias: cambio de la hoja 02 a Supabase

Estado: **borrador**. Nada de esto está aplicado ni encendido. Cada paso marcado **[autorización]** espera el sí de Lucho.

## Qué cambia y qué no

| | Interruptor apagado (como hoy) | Interruptor encendido |
|---|---|---|
| Panel «CML · Familias» | Lee y escribe la hoja 02 por el puente | Lee y escribe `leads` y `lead_actividades` |
| Familia nueva de la web | El CMC la copia a la hoja 02 cada hora (minuto :10) | Se crea su lead en Supabase al inscribirse; el CMC ya no la copia |
| Compita nuevo de la web | El CMC lo copia a la hoja 03 | Igual: no cambia |
| Pago real en el portal | Nada en el CML | El lead con el mismo correo pasa a Cliente |
| Resumen diario | Solo si `CML_RESUMEN_DIARIO=activo` (lee la hoja) | Igual, lee Supabase y avisa de familias sin lead |

El interruptor es una sola fila (`cml_interruptores`, clave `cml_supabase`). Se cambia con un solo comando y el efecto es inmediato, sin desplegar. Si la migración no está aplicada, todo se comporta como apagado.

## Antes de empezar

1. **[autorización]** Inscripción de prueba de una familia por la web, para confirmar que hoy llega a la hoja 02 (la rama de familias no se ha probado en producción desde el cambio a Supabase).
2. Revisar el borrador #33.

## Pasos

1. **[autorización]** Unir #33 y desplegar. No cambia nada: sin migración el interruptor se lee como apagado, la ruta de copia responde «falta aplicar la migración» y el resumen está apagado.
2. **[autorización]** Aplicar `supabase/migrations/20261221_cml_leads.sql` en staging y correr `tests/sql/cml_leads.sql` allí (26 casos; se revierte solo).
3. **[autorización]** Aplicar la misma migración en producción. Crea tablas vacías, el interruptor apagado y los dos disparadores, que no actúan mientras esté apagado. Comprobación:
   ```sql
   select activo from public.cml_interruptores where clave = 'cml_supabase';  -- false
   select count(*) from public.leads;                                         -- 0
   ```
4. Ensayo de la copia (no escribe nada): `POST /api/admin/cml/importar` con cuerpo `{}` desde una sesión de administrador raíz con el autenticador recién confirmado. Revisar `plan.avisos` y `plan.bloqueados`. Un bloqueado es una familia válida abierta sin responsable: se asigna en la hoja o se decide un `responsablePorDefecto`.
5. **[autorización]** Ventana de cambio, unos 15 minutos, justo después de una sincronización del CMC (por ejemplo a las :15):
   1. Nadie edita la hoja 02 ni el panel durante la ventana.
   2. Copia: `POST /api/admin/cml/importar` con `{ "ejecutar": true, "responsablePorDefecto": "<Lucho o Juan>" }`. Debe decir tantos importados como leads tiene la hoja.
   3. Encender:
      ```sql
      select public.cml_cambiar_interruptor(true, '<correo de quien lo hace>');
      ```
   4. Verificar en el panel: el mismo número de leads que la hoja y la ficha de uno con su historial.
   5. Después de la siguiente sincronización (:10), repetir la copia del paso 2. Recoge cualquier familia que haya llegado a la hoja entre la copia y el encendido; lo ya copiado no se toca.
   6. Proteger la pestaña 02 como solo lectura y anotar arriba «El CML se lleva en el panel desde <fecha>».
6. **[autorización]** Encender el resumen diario: variable `CML_RESUMEN_DIARIO=activo` en Netlify.
7. Primeras 48 horas: revisar el resumen diario y, si aparece algo, los eventos de fallo:
   ```sql
   select tipo, creado_en, datos from public.eventos
    where modulo = 'comercial' and tipo in ('lead_no_creado', 'lead_no_convertido') order by creado_en desc;
   ```

## Vuelta atrás

1. Apagar:
   ```sql
   select public.cml_cambiar_interruptor(false, '<correo de quien lo hace>');
   ```
   El panel vuelve a la hoja al instante. Las familias que se inscribieron con el interruptor encendido vuelven a servirse al CMC y aparecen en la hoja 02 en la siguiente sincronización (:10). Nada se borra.
2. Quitar la protección de la pestaña 02.
3. Lo que el equipo registró en el panel mientras estuvo encendido queda en Supabase y no vuelve solo a la hoja. Listarlo y pasarlo a mano:
   ```sql
   -- reemplazar :desde por la hora en que se encendió (evento cml_supabase_encendido)
   select codigo, estado, responsable, proxima_accion, fecha_proxima, motivo_perdida, actualizado_en
     from public.leads where actualizado_en >= :desde order by codigo;
   select l.codigo, a.fecha_hora, a.canal, a.operador, a.resultado, a.nota
     from public.lead_actividades a join public.leads l on l.id = a.lead_id
    where a.fecha_hora >= :desde and a.huella <> 'importado' order by a.fecha_hora;
   ```
4. Para volver a encender más tarde: repetir la copia (solo agrega códigos nuevos; un lead que cambió en la hoja después de la vuelta atrás no se actualiza solo) y encender.

## Aviso de familia sin responsable

Viene incluido (antes era el borrador #34, que queda reemplazado). Lee la misma fuente que el panel, así que funciona igual antes y después del cambio. Se enciende con la variable `CML_ALERTA_DESDE=<fecha de arranque de la campaña>` en Netlify **[autorización]**; los leads que ya avisó no vuelven a avisar después de la copia, porque conservan su código CLI-.
