# Historial de versiones

La versión vigente está en `lib/version.ts` y se ve en el panel (menú lateral, abajo; en el teléfono, arriba junto al título). Se sube cuando entra algo relevante y se anota aquí, la más nueva primero.

Reglas: mayor = cambio grande o lanzamiento; menor = función nueva; parche = arreglo. La etapa `beta` sale cuando el sistema corre una o dos semanas con uso real sin sorpresas.

## 1.16.17-beta.1 (2027-01-02)

Botón «Cerrar sesión» en el panel (menú lateral; en el teléfono, al final de Más) y en el portal nuevo (Mi cuenta). Sin migraciones.

## 1.16.16-beta.1 (2026-12-29)

Las zonas de un compita ya no se recortan a 100 letras al guardar (INC en la bitácora). Sin migraciones.

## 1.16.15-beta.1 (2026-12-28)

Se venden solo «A la carta» y «Compañía Plus» (más la visita extra). «Compañía» deja de ofrecerse; lo ya pagado sigue igual. Sin migraciones.

## 1.16.14-beta.1 (2026-12-28)

La ficha del cliente llega con el teléfono y el estado que escribió al registrarse en la página. Sin migraciones.

## 1.16.13-beta.1 (2026-12-28)

Elegir la hora de la entrevista: día y hora en dos desplegables, en vez de la lista larga. Sin migraciones.

## 1.16.12-beta.1 (2026-12-28)

El aviso «no puede atender tu solicitud» se quita en cuanto el cliente hace una solicitud nueva. Sin migraciones.

## 1.16.11-beta.1 (2026-12-28)

Encuentra tu compita: fotos más grandes (84 px) y tarjetas más compactas, en dos columnas en escritorio. Sin migraciones.

## 1.16.10-beta.1 (2026-12-28)

Mapa de Ver como: todas las tarjetas se pueden abrir; nueva vista previa del contrato del cliente. Sin migraciones.

## 1.16.9-beta.1 (2026-12-28)

Sin visitas disponibles, el portal muestra los planes en la misma pantalla para pagar directo (antes «Pedir mi plan» solo avisaba al equipo). Sin migraciones.

## 1.16.8-beta.1 (2026-12-28)

La llegada del compita manda un solo correo (el de confirmar el inicio, con el aviso de abrir la puerta y la foto), en masculino y con enlace al portal. Sin migraciones.

## 1.16.7-beta.1 (2026-12-28)

Selfie: la foto tomada salía en blanco (la política de seguridad bloqueaba la vista previa) y el botón quedaba fuera de la pantalla. El cliente compara las dos fotos, las amplía con un toque y confirma sin desplazarse; las opciones de problema quedan en «Algo no cuadra». Sin migraciones.

## 1.16.6-beta.1 (2026-12-28)

Cuando el compita va en camino o llega, el cliente recibe un correo al momento (antes solo salía en la campana). El portal muestra un aviso grande «va en camino» hasta que llega. Sin migraciones.

## 1.16.5-beta.1 (2026-12-28)

Selfie de llegada: la cámara salía en negro en iPhone. La imagen se conecta cuando el video ya está en pantalla y «Tomar la foto» se activa solo con imagen. Sin migraciones.

## 1.16.4-beta.1 (2026-12-28)

Los avisos al compita dicen que el servicio se presta en Venezuela y que las horas son de Venezuela. El portal del cliente muestra en Inicio el rechazo de una solicitud durante 7 días. Sin migraciones.

## 1.16.3-beta.1 (2026-12-28)

En Más, Invitar, el administrador puede eliminar una invitación que nunca se activó (con confirmación). Sin migraciones.

## 1.16.2-beta.1 (2026-12-28)

Arreglos: el pago simulado de un segundo cliente no se registraba; eliminar cuenta fallaba con visitas; resumen diario y «ver como» usaban columnas que no existen; enlace roto en el pago. La cuenta que el cliente elimina ahora sale de las listas y conserva su información. Los compitas rechazados salen de las listas (vista «Rechazados») y no pueden crear un perfil nuevo. Sin migraciones.

## 1.16.1-beta.1 (2026-12-24)

El enlace para completar la inscripción del compita vale 3 días (antes 14, o 7 el de Invitar). El correo y la pantalla de enlace vencido dicen que escriban para recibir otro. El formulario muestra hasta qué día y hora se puede completar. Los ya enviados conservan su plazo. Sin migraciones.

## 1.16.0-beta.1 (2026-12-23)

Botón «Ayuda» en el portal del cliente, junto a la campana y visible en todas las pestañas (`/portal?ayuda=1`, con el tema en la dirección). El cliente elige un tema y le escribe al equipo; el mensaje abre una tarea «Mensaje de cliente» en la Bandeja (una por tema; lo que agregue se suma) y el equipo responde desde ahí. La respuesta se lee en el portal, suena en la campana y sale un correo que avisa sin copiar el texto. Un problema con una visita es urgente y suena por Telegram, también sin el texto. Máximo 5 mensajes por hora. El texto vive solo en `mensajes_ayuda` y se borra al anonimizar la cuenta. Lógica en `lib/ayuda-portal.ts`, prueba 154. Migración `20261223_mensajes_ayuda.sql`, ya aplicada en producción. Además, la prueba 153 impide que el código vuelva a crear o usar contraseñas.

## 1.15.6-beta.1 (2026-12-23)

Una visita agendada que no ha empezado ya no dice «Visita en curso» en el chat, y su paso dice «Próxima». Sin migraciones.

## 1.15.5-beta.1 (2026-12-23)

En el portal, elegir día y hora va debajo del chat. Sin migraciones.

## 1.15.4-beta.1 (2026-12-23)

En iPhone el menú de abajo del portal ya no deja ver la página por debajo (pendiente de comprobar en un iPhone real). Sin migraciones.

## 1.15.3-beta.1 (2026-12-23)

Arreglo grave: en el portal nuevo no aparecía el cuadro para elegir día y hora de la visita. Sin migraciones.

## 1.15.2-beta.1 (2026-12-23)

El día y las horas de la visita se eligen en listas desplegables (hora de Venezuela), porque en el teléfono el calendario no se veía. Sin migraciones.

## 1.15.1-beta.1 (2026-12-23)

Arreglo al registrar la fecha de la visita: «hoy» se calcula con la hora de Venezuela, las casillas tienen nombre y el botón está siempre activo: si algo falta, lo dice al tocarlo. Sin migraciones.

## 1.15.0-beta.1 (2026-12-23)

Punto rojo en Seguimiento cuando hay mensajes nuevos entre cliente y compita (permiso de chats). Se quita al abrir Seguimiento. Sin migraciones.

## 1.14.7-beta.1 (2026-12-23)

Al registrar la dirección, el cliente ve «beneficiario del servicio» en lugar de «contacto en el sitio». El dato guardado y los avisos al equipo no cambian. Sin migraciones.

## 1.14.6-beta.1 (2026-12-23)

Todos los textos tratan al compita en masculino (portal, correos, Telegram, panel y manual). La prueba 150 lo vigila. Sin migraciones.

## 1.14.5-beta.1 (2026-12-23)

Redacción más clara sobre dónde será la visita y quién más estará, en la solicitud y en la ficha del cliente. Sin migraciones.

## 1.14.4-beta.1 (2026-12-22)

En la ficha del cliente, «País donde vives» es una lista desplegable. Sin migraciones.

## 1.14.3-beta.1 (2026-12-22)

Arreglo: cuatro botones del portal abrían «Enlace inválido» porque `/pago` necesita la solicitud. «Ver cómo pagar» y «Sí, quiero contratarla» ya la llevan. «Sin plan» y «Plan agotado» avisan al equipo («Pedir mi plan») hasta que haya pantalla de recarga. Sin migraciones.

## 1.14.2-beta.1 (2026-12-22)

Se quitó de todas las pantallas el aviso «Texto provisional, pendiente de revisión legal», por decisión de Juan. Los textos siguen sin revisión de un abogado. Las versiones internas no cambian (nadie tiene que volver a aceptar).

## 1.14.1-beta.1 (2026-12-22)

Punto rojo en «CML · Familias» con las familias nuevas sin responsable; se quita al asignarlas. Sin migraciones.

## 1.14.0-beta.1 (2026-12-22)

En Más, Invitar: crear un compita o un cliente de prueba ya aprobado, con su enlace de entrada. Pide el permiso «cuentas». El cliente lleva un plan de cortesía de $0 (referencia PRUEBA). Van a la base real y llevan «(prueba)» en el nombre. Sin migraciones.

Se quitó de la solicitud del cliente la casilla «Hay alguien con quien el compita no debe quedarse a solas».

## 1.13.4-beta.1 (2026-12-22)

Al registrar o editar un compita desde el panel, la zona se elige en dos listas (estado y municipio), con varias zonas posibles. Ya no se escribe a mano. Sin migraciones.

## 1.13.3-beta.1 (2026-12-22)

Arreglo: en el teléfono no se veía el botón para aceptar el acuerdo del compita (ni el contrato del cliente, que usa la misma pantalla). El texto ya no va en una caja con desplazamiento propio y abajo hay una barra fija: «Ir al final para aceptar» y, al llegar, la casilla y «Aceptar». Sin migraciones.

## 1.13.2-beta.1 (2026-12-22)

CML · Familias, dos arreglos (ver INC-004 en `docs/incidentes.md`).
1. Abrir una ficha o cambiar de filtro ya no muestra «Cargando familias…» ni vuelve a pedir todas las familias al Centro de Mando. Causa: el panel envuelve cada sección en `<Suspense key={dirección}>` (`app/panel/page.tsx`), así que `router.replace` desmontaba la pantalla. Ahora el filtro y la ficha abierta viven en el estado del componente (se leen de la dirección solo al entrar o recargar) y la dirección se actualiza con `history.replaceState`, sin depender de que Next sincronice `useSearchParams` (lo que falló en 1.13.1).
2. Las tarjetas Nuevos y Vencidos ya no cuentan filas calificadas como Prueba, Duplicado, Aspirante Compita o No calificado (`esFamiliaPorTrabajar` en `lib/cml-agenda.ts`).
Comprobado en un banco local con Next real y la misma estructura del panel (Suspense con clave = dirección): la ficha abre en ~0,1 s sin volver a pedir la lista; recargar mantiene la ficha; filtros y «Soy Juan» funcionan. El mismo banco reproduce el parpadeo de 1.13.0 (~1,4 s y la lista pedida de nuevo) y el fallo de 1.13.1. Pruebas: 152 suma la exclusión y una guardia contra volver a navegar.

## 1.13.1-beta.1 (2026-12-22) · REVERTIDA

Publicada y revertida el mismo día (#36, revertida en #37): la dirección cambiaba pero la ficha no se abría. Ver INC-004.

## 1.13.0-beta.1 (2026-12-22)

CML · Familias nuevo (sustituye la bandeja y la ficha anteriores; diseño aprobado por Lucho sobre un boceto interactivo).
1. Bandeja: «Soy Lucho / Juan» filtra «Mis familias» (ordenadas: por contactar, atrasadas, hoy por hora, próximas). Tarjetas Nuevos (sin responsable, menos de 24 h) y Vencidos (más de 1 día sin responsable), botón «Hoy te toca contactar a N familias» y píldora de atrasadas; todos son filtros y viven en la dirección (`cml_f`, `cml_id`). Refresco solo cada 60 s y al volver a la pestaña.
2. Ficha: teléfono, correo y estado del familiar junto al nombre; zona horaria de la familia deducida del teléfono (`lib/zona-telefono.ts`, códigos de área de EE. UU. y prefijos europeos) y corregible a mano en números de EE. UU.; responsable obligatorio antes de trabajar; registrar llamada o mensaje con «¿Respondió?» y la observación con un solo botón; próximo contacto con calendario en la HORA DE LA FAMILIA y aviso de fuera de horario (antes de 8 a. m. o desde 9 p. m.); historial con las observaciones plegadas en nubes; «Contrató un servicio → Familias» (pago confirmado + invitación al portal con el flujo de `invitarCliente`, así aparece en Personas › Clientes) y «Descartar · no le interesa» con Deshacer.
3. Tiempo (`lib/cml-agenda.ts`): la cita se guarda como instante UTC + zona IANA; cada operador la ve en la zona de su navegador (Nueva York, Santiago). Cambios de hora con Intl, sin desfases fijos.
4. Estado y calificación pasan a ser automáticos y ocultos: primer contacto → Contactado, respondió → Interesado, contrató → Cliente, descartado → Perdido.
5. Puente del Centro de Mando v3 (archivo fuera del repo): acción nueva `registrarEvento` (atómica e idempotente, contrato v2 intacto), hoja nueva «CML · Agenda», asignación a prueba de choques («Ya tiene responsable»). Probado en la copia TEST: 23/23. Si el puente de producción sigue en v2, la pantalla lo avisa y queda en solo lectura.
Ruta: `/api/admin/cml` suma las operaciones `evento` y `contrato`. Se monta sobre la capa de fuentes del 1.12 (`lib/cml-fuente.ts`): la fuente «hoja» suma `registrarEvento` (puente v3). La fuente Supabase todavía NO tiene eventos v3: si se enciende el interruptor antes de adaptarla, la pantalla queda en solo lectura (no se rompe). Pendiente antes de encender Supabase: ajustar la migración `20261221_cml_leads.sql` (sin aplicar) a la pantalla nueva — permitir familias abiertas sin cita («Por contactar»), guardar la cita con hora y zona, y «respondió» — y escribir `registrarEvento` para Supabase. Pruebas: nueva 152 (7); 145 ajustada (la ficha devuelve el correo, a pedido).

## 1.12.0-beta.1 (2026-12-21)

CML · Familias sobre Supabase (BORRADOR completo; nada aplicado ni encendido en producción). Plan de cambio y vuelta atrás: `docs/cml/cambio-a-supabase.md`.
1. Migración `20261221_cml_leads.sql` (solo agrega, SIN APLICAR): tablas `leads`, `lead_actividades` y `lead_responsables`, y funciones `cml_registrar_contacto`, `cml_actualizar_seguimiento` y `cml_convertir` (solo service_role). La base hace cumplir que ningún lead abierto se quede sin próxima acción con fecha, que una familia válida abierta tenga responsable, que Perdido tenga motivo y que la bitácora no se edite.
2. Un solo interruptor en la base (`cml_interruptores`, clave `cml_supabase`, nace apagado; se cambia con `cml_cambiar_interruptor`, que deja evento). Apagado, o sin la migración aplicada, todo sigue como hoy. Encendido: la misma pantalla y la misma ruta `/api/admin/cml` leen y escriben en Supabase (`lib/cml-supabase.ts`) en vez de la hoja; cada familia nueva de la web crea su lead allí (disparador en `postulaciones`, que nunca hace fallar la inscripción); el CMC deja de copiar a la hoja 02 las familias que ya tienen lead; y un pago real en el portal pasa el lead del mismo correo a Cliente (disparador en `pagos_plan`; ignora los pagos simulados). Apagarlo es la vuelta atrás, sin desplegar. Con Supabase, el enlace de WhatsApp sale del teléfono validado (+código de país), lo que corrige los números de EE. UU. sin el 1.
3. Copia única de la hoja 02 y de «CML · Historial»: `POST /api/admin/cml/importar` (solo raíz, con confirmación reciente del segundo factor). Sin `ejecutar: true` es un ensayo que no escribe. Normaliza teléfonos sin adivinar, completa el siguiente paso que falte con un valor visible y avisa de cada corrección; no escribe nada si hay una familia válida abierta sin responsable (se indica `responsablePorDefecto`). Repetible: lo copiado no se toca.
4. Aviso de familia sin responsable (antes en el borrador #34): cron `cml-sin-responsable` cada hora en el minuto 25 (después de la sincronización del CMC). Lee la misma fuente que el panel (hoja 02 o Supabase) y, por cada familia abierta sin responsable y sin descartar que entró desde `CML_ALERTA_DESDE`, abre una tarea en la Bandeja del panel y suena el Telegram del administrador, una sola vez por lead. Apagado sin `CML_ALERTA_DESDE`.
5. Resumen diario del CML por Telegram al administrador (8 am de Nueva York, `/api/cron/cml-resumen`): vencidos, para hoy, nuevos, sin calificar, familias válidas sin responsable y, con el interruptor encendido, inscripciones de familia sin lead. Apagado salvo `CML_RESUMEN_DIARIO=activo`.
6. Siguiente paso obligatorio en las dos fuentes: registrar un contacto en un lead abierto pide el siguiente paso y su fecha (de hoy en adelante); guardar el seguimiento ya no admite acción y fecha vacías; cerrar como Perdido pide un motivo de una lista.
Pruebas: `tests/sql/cml_leads.sql` (26 casos, también en CI), `tests/145-cml` actualizada, `tests/149-cml-supabase`, `tests/150-cml-aviso-sin-responsable` y `tests/151-cml-cambio` nuevas.

## 1.11.1-beta.1 (2026-12-19)

Registro de envíos de la planilla.
1. Cada vez que se envía la planilla queda guardado cuándo y quién la envió (envío automático del CMC = sin persona). La ficha muestra «Planilla ya enviada N veces» con ese historial, también tras refrescar, y el botón pasa a «Volver a enviar planilla». Evita que dos administradores se la manden sin saberlo.
2. Migración `20261219_planilla_enviada_por.sql` (solo agrega la columna `onboarding_tokens.enviado_por`). Aplicada en producción el 2026-12-22.

## 1.11.0-beta.1 (2026-12-19)

Enviar la planilla (de nuevo) a un compita del CMC que no la completó, con su perfil ya cargado.
1. Botón «Enviar planilla» en la ficha del compita (solo administrador raíz), visible cuando aún no entregó su verificación. Primero muestra a quién va y por dónde, y pide confirmar. Manda el correo con el enlace, que vale 14 días, y lo devuelve para copiarlo y mandarlo por otro canal. Reenviar anula el enlace anterior sin usar: queda uno solo vivo. No se envía a quien ya está verificado, ya entregó la planilla o está bloqueado. Ruta: `/api/admin/enviar-planilla` (GET vista previa, POST envía).
2. La planilla de un compita del CMC llega con TODO lo que ya tiene en su perfil precargado (teléfono, zona, «sobre ti», servicios, foto y horarios, además de nombre y correo), para que solo corrija y complete lo que falta. La foto de perfil existente se conserva si no sube otra.
3. El mensaje de la ficha cuando no hay verificación ya no repite «no encontrado».
4. Al completar la planilla (compita nuevo o del CMC) llega una tarea a la Bandeja para revisarla; antes el equipo no se enteraba. Sin Telegram.
Motivo: los compitas del CMC que ya recibieron la bienvenida con la planilla vieja (Carlos Lira y otros) no volvían a recibir nada. Sin migraciones. Pruebas: `tests/143` y `tests/144`.

## 1.10.0-beta.1 (2026-12-19)
Revisión de la verificación por partes. (1) En la ficha del compita, «Verificación de identidad» se ve al abrirla y cada pieza (cédula, antecedentes, cada red, cada referencia) se aprueba o se marca «Hay un problema» por separado, con un motivo de una lista (borroso, cortado, no se lee, no coincide con la cédula, vencido, otro) y una nota opcional; queda quién y cuándo. (2) Resumen de una línea arriba del bloque: «Verificación: cédula aprobada · antecedentes con problema». (3) «Pedir otro documento» NO envía de inmediato: abre una confirmación con el mensaje exacto, por dónde saldría (Telegram, correo o ninguno) y un recuadro para EDITARLO; solo al pulsar «Enviar este mensaje» sale (`GET|POST /api/admin/pedir-documento`). Después del texto se agrega, sin poder editarse, el enlace a su «Mi perfil» (el de siempre, 24 horas, el mismo que da `/perfil` en Telegram) y la línea «Si el enlace venció, escribe /perfil…». (4) El compita sube el documento DENTRO de «Mi perfil»: arriba aparece el aviso con el motivo y la subida (`POST /api/compita/perfil/documento`, misma revisión de calidad que la planilla, compartida en `lib/documento-subida.ts`); subir un documento no gasta el enlace del perfil. Al subirlo esa parte vuelve a «pendiente» (lo ya aprobado se conserva) y el equipo recibe una TAREA en la Bandeja (Atención) para revisarlo. (5) Verificar a un compita nuevo exige cédula Y antecedentes aprobados y el error dice cuál falta; redes y referencias no frenan. Uno ya verificado no se toca. (6) Rutas nuevas `POST /api/admin/revisar-verificacion` y `/api/admin/pedir-documento` (solo administrador raíz). Migración `20261219_revision_verificacion.sql` (solo agrega una columna `revision`). (7) Redes y referencias se revisan UNA POR UNA: cada red (Instagram, Facebook, X) y cada referencia (1 y 2) tiene su propio estado y motivo (redes: no abre, está privada, no parece ser la persona; referencias: no respondió, no lo confirmó, el número no funciona), porque una puede responder y la otra no. Ninguna frena la verificación; el resumen dice «redes 1 de 2 revisadas · referencias 1 de 2 confirmadas». (8) Cuarto campo «Otra red» en la planilla (TikTok, LinkedIn, YouTube...): acepta cualquier sitio público https, sin IP, puerto ni usuario en la dirección; se revisa como las demás. (9) Dos falsos rechazos corregidos al probar en staging: la revisión de nitidez de documentos rechazó una foto nítida (midió 0.53 con mínimo 0.55) y el umbral bajó a 0.40; y guardar «Mi perfil» fallaba con «La foto debe subirse desde el formulario» para quien tenía la foto guardada en otro lugar aunque no la tocara (en producción 5 compitas apuntan a la foto del proyecto viejo y 24 a fotos de muestra): una foto que no cambió ya no se vuelve a validar, una nueva se valida igual. Pruebas: `tests/144-revision-verificacion.test.ts`. Se probó primero en la base de pruebas (staging), no en producción.

## 1.9.1-beta.1 (2026-12-17)
Destrabe de la visita detenida por «no es mi compita» (cierra el pendiente de 1.9.0). (1) La alerta urgente abre en la Bandeja la tarea «Decidir sobre la identidad», con ventana de dos decisiones SOLO para el administrador (ruta `POST /api/admin/identidad-llegada`, permiso `raiz`; un colaborador la ve apagada con la razón). «Era ella, continuar»: borra el rechazo, marca `llegada_resolucion = identidad_confirmada`, el compita recibe el botón de iniciar por Telegram, el cliente ve «El equipo de Compaz verificó a tu compita» y ya no ve los botones de rechazo; si ya estaba confirmando, el cliente recupera sus 5 minutos completos. «No era ella, cancelar» (pide confirmación): cancela la visita sin costo (cancelación justificada, el crédito vuelve), el cliente recibe el aviso neutro `cancelacion_equipo_cliente`, el compita es avisado ANTES de bloquearse (bloquear le quita Telegram) y queda bloqueado. (2) Sin espera infinita (`lib/llegada-identidad.ts`, en la escalera cada 5 minutos): a los 10 minutos segunda alerta urgente; a los 30 la visita se cancela sin costo, se avisa al compita que puede retirarse y NO se bloquea (nadie lo resolvió), con alerta urgente al equipo para revisar. (3) Todo queda en eventos y en Actividad con el nombre de quien decidió; manual del equipo con la situación nueva (`sit-identidad-compita`). (4) La migración `20261217_llegada_selfie.sql` suma la columna `llegada_resolucion` (sigue SIN aplicar). Pruebas: nueva 148 (10); 37 con la ruta nueva. NO HECHO: aprobación previa de los textos por el usuario (se escribieron al construir; conviene revisarlos), probarlo con un teléfono real, y que el equipo pueda deshacer un bloqueo desde la tarea (se hace por Personas, como cualquier bloqueo).

## 1.9.0-beta.1 (2026-12-17)
Selfie de llegada con verificación del cliente. (1) Al tocar «Iniciar visita», el bot ya NO pide una foto por Telegram: manda un enlace web de un solo uso (20 minutos) a `/llegada/[token]`, que abre la cámara frontal EN VIVO (`getUserMedia`; a propósito no hay selector de archivos ni galería, para que no se pueda subir una foto vieja). La instrucción pide cara y fachada en la misma foto: que se vean la puerta o la entrada del edificio. Se guarda igual que antes (bucket privado, sin metadatos, borrado a los 90 días) por `POST /api/visita/llegada-selfie`, autorizado solo con el enlace; si no se pudo guardar, el enlace se devuelve para repetir. Luego el compita sigue en Telegram con su teclado de llegada. (2) El cliente ve, en la tarjeta «llegó», la selfie junto a la foto de perfil del compita («Su perfil» y «Ahora, en tu puerta») y tres respuestas, cada una con su ⓘ: «No es mi compita» (detiene la visita, alerta URGENTE al equipo y el compita espera afuera), «No es mi casa» (el compita revisa la dirección, aviso sin urgencia, no detiene) y «No se ve bien» (enlace nuevo para otra foto; la nueva borra el rechazo). Confirmar y empezar sigue siendo el «sí». (3) Mientras haya «no es mi compita» o «no se ve bien»: el compita no puede iniciar, el cron `aviso-inicio-visita` no auto-confirma y el cliente tampoco puede confirmar (409) hasta que el equipo resuelva; ese destrabe por parte del equipo AÚN NO TIENE pantalla ni botón en el panel. (4) Migración `20261217_llegada_selfie.sql` (solo agrega: tabla `llegada_tokens` con RLS cerrada y las columnas `llegada_rechazo` y `llegada_rechazo_en` en `visitas`): NO APLICADA todavía, hay que aplicarla antes de publicar porque local y producción comparten base. Pruebas: 48 y 65 actualizadas, 142 con la excepción de `/llegada/[token]`, nueva 147 (11). NO HECHO: aviso en `/privacidad` y en el acuerdo del compita de que la selfie muestra su rostro (texto legal pendiente de revisión), botón del equipo para resolver «no es mi compita», revisión en un teléfono real (cámara frontal en iOS Safari y Android Chrome; solo se probó la lógica del servidor y los textos de las pantallas), y limpieza de enlaces vencidos en `llegada_tokens`. Reconocimiento facial automático: descartado a propósito (datos biométricos); la comparación la hace el cliente a ojo.

## 1.9.0-beta.1 (2026-12-18)
Compitas del CMC y rechazo con motivo. (1) Hallazgo: Carlos Lira (COM-0865) entró por el CMC y se activó sin cédula ni antecedentes, porque la verificación solo existía en la planilla de inscripción y un compita del CMC nunca la veía (recibía «activa Telegram» y luego «Mi perfil», versión corta). (2) Ahora, cuando el CMC habilita a alguien, la sincronización le crea una invitación personal (14 días, `onboarding_tokens.compita_id`) y le manda la planilla por correo (`sendInvitacionPlanillaCmc`); la planilla precarga su nombre y correo, COMPLETA su perfil existente (no crea otro ni lo rechaza con «ya tienes perfil»), guarda la verificación y recién entonces recibe el correo de Telegram. Sigue inactivo hasta que el equipo lo aprueba (`lib/inscripcion-cmc.ts`). (3) No se puede verificar a un compita sin su verificación (cédula, antecedentes, referencias, declaración): `exigirVerificacion` en `verificarCompita`, con aviso que explica qué falta; uno ya verificado no se toca. (4) Botón «Rechazar» en la ficha (solo a quien aún no está verificado ni bloqueado): pide un motivo de 10 a 500 letras y guarda motivo, quién y cuándo (`rechazo_motivo`, `rechazado_por`, `rechazado_en`); queda inactivo y fuera del mapa; verificarlo después borra el rechazo; la ficha muestra «Rechazado el… por… Motivo…». Ruta nueva `/api/admin/rechazar-compita` (permiso `cuentas`). No envía correo al compita rechazado: decidir aparte si se le avisa. MIGRACIÓN `20261218_invitacion_cmc.sql` (solo agrega 1 columna a `onboarding_tokens` y 3 a `compitas`): SIN APLICAR en producción al escribir esto. NO HECHO: invitar a la planilla a los compitas del CMC que ya existen (Carlos y 4 más), pantalla de chequeo final con lista de verificación, y el cruce con lo dicho en la entrevista oral (se hará en el futuro). Pruebas: 143 (nueva) y ajustes en 07, 20, 82 y 110.

## 1.8.0-beta.1 (2026-12-10)
La planilla de inscripción del compita (`/onboarding`) se aligeró y se partió en pasos, a partir de un repaso punto por punto con el usuario (todos los textos aprobados antes de tocar código). (1) Pantalla de inicio «Antes de empezar»: qué tener a mano (cédula, certificado de antecedentes en PDF o foto, nombre y teléfono de 2 referencias, foto), aviso de que las fotos deben ser nítidas, completas y no de una pantalla, y «Resérvate unos 5 minutos» (estimación a cronometrar). A propósito NO dice que lo llenado se guarda: el guardado en el navegador sigue funcionando en silencio y, al volver, sale «Continuamos donde lo dejaste». (2) Tres pantallas: Tus datos (nombre, correo, WhatsApp, zonas, foto de perfil), Lo que ofreces (sobre ti, servicios, horarios) y Verificación; botones Siguiente, Atrás y Crear mi perfil; cada pantalla valida lo suyo y el envío al servidor ocurre solo al final; la barra muestra 4 pasos (el último, Telegram). El borrador guarda también la pantalla y la ruta de los documentos ya subidos, nunca la cédula escrita ni las referencias. (3) Documentos: se suben al elegirlos (`components/onboarding/SubidaDocumento.tsx`), con vista previa «¿Se lee bien? Cambiar», dibujos de los errores comunes (borrosa, cortada, con reflejo, de pantalla) y avisos cortos; se subió la resolución de la foto de documentos (2400 px, antes 1600) para que se lean los números. El servidor rechaza fotos muy pequeñas, oscuras o claramente borrosas con un mensaje que dice qué hacer (`lib/calidad-documento.ts`); es conservador a propósito y NO detecta una foto de una pantalla (lo cubren el aviso y la revisión del equipo); los umbrales se calibraron con imágenes sintéticas, NO con fotos reales de cédulas: conviene vigilarlos con los primeros registros y ajustarlos si rechazan fotos buenas. Tope de 10 subidas por hora por invitación (espera nueva `documentos_subidas`). (4) Las redes sociales ya NO bloquean el registro; se piden sin asterisco con «Deben ser públicas… aumentan tus posibilidades de aprobación»; si se escribe un enlace, sigue validándose que sea de Instagram, Facebook o X; el panel muestra «Sin redes». (5) Horarios: texto nuevo y contador «Llevas 45 min de 2 h» que pasa a «Listo: …»; el mínimo de 2 horas ahora también se revisa en la pantalla. (6) Se quitaron del registro: «Habilidades especiales» (ahora «Sobre ti» pide la habilidad y trae un ejemplo), los servicios «Próximamente» y el video de YouTube con su guía, que viven en Mi perfil (se agregó ahí la guía para subir el video como «No listado»). Se quitaron además la ayuda de zonas y la de la foto, y un aviso repetido en servicios. Pruebas: 128 (12), y se actualizaron la 83, 84 y 127 por lo que ya no está en el registro. NO HECHO: botón del panel «no se ve bien, pide otra foto»; una frase tras el registro que invite a agregar el video desde el perfil; probar un registro completo de punta a punta con archivos reales.

## 1.7.0-beta.1 (2026-12-09)
Verificación de identidad en la inscripción del compita (`/onboarding`). El formulario pide ahora: cédula (V o E más 6 a 9 números), foto de la cédula, certificado de antecedentes penales (foto o PDF), al menos una red social (Instagram, Facebook o X), 2 referencias laborales (nombre, teléfono y cargo; se agregó el nombre porque sin él no se sabe a quién llamar) y una casilla de declaración de veracidad. Todo es obligatorio para quien se registra con invitación; el administrador puede registrar sin ello. Los datos viven en la tabla NUEVA `compita_verificacion` (no en `compitas`, que alimenta el perfil público), con RLS sin políticas: solo el servidor la lee. Los dos documentos van a un bucket PRIVADO `documentos-compitas` (`/api/onboarding/upload-documento`, autorizado con el token de invitación; la cédula se limpia de metadatos GPS), y el panel solo los abre con enlace firmado de 5 minutos (`GET /api/admin/verificacion-compita?id=`, solo administrador raíz). La cédula es única: no se puede registrar dos veces. Las rutas de archivo se atan al token (`carpetaPendiente`), así nadie apunta a archivos de otra persona. Estos campos NO entran en el borrador del navegador (localStorage) y no se piden al corregir datos tras registrarse. Migración `20261209_verificacion_compita.sql`, YA APLICADA en producción (`compaz-prod`, 2026-12-09) y verificada: RLS activa, sin políticas, sin permisos para anon ni authenticated, bucket privado. Declaración de veracidad (`lib/declaracion-compita.ts`, versión `provisional-1`): TEXTO LEGAL PROVISIONAL redactado por el sistema, pendiente del abogado; la pantalla lo avisa. NO HECHO: pantalla en el panel para ver estos datos (solo existe la ruta), aviso de privacidad (`/privacidad`) sobre cédula y antecedentes, limpieza de archivos subidos que nunca llegaron a registrarse, y compitas ya existentes (no tienen verificación). La prueba 127 sube su tope de palabras de 290 a 380 por esta sección nueva. Prueba 128-verificacion-compita (3). La prueba 56 sigue fallando por `app/page.tsx` y `DashboardMockup.tsx`.

Al subirla a main se fusionó origin/main (versiones 1.4.2 a 1.6.1) y se renumeró de 1.4.0 a 1.7.0. Con esta entrada también sale a producción el contrato electrónico (1.3.49 y 1.3.50, abajo), cuyas migraciones ya estaban aplicadas.

## 1.6.1-beta.1 (2026-12-01)
El ajuste de los compitas de demostración ahora es un interruptor de verdad, arriba de Más, Ajustes y separado del resto. Pide confirmar al cambiarlo y queda registrado; solo el administrador lo mueve.

## 1.6.0-beta.1 (2026-12-01)
Publicación única que junta el trabajo de las versiones 1.4.2 a 1.4.6 (abajo, con su detalle) con el CMC fase 2A y el puente CML de Luis (1.5.0 y siguientes). Resumen de lo mío: interruptor para ocultar los perfiles de demostración (apagado por defecto: al publicar desaparecen del listado hasta que se encienda en Ajustes), Ver como… con Mapa del sistema y Revisar errores, contacto visible para el administrador, eliminación de cuentas en lote y ficha de persona rediseñada.

## 1.4.6-beta.1 (2026-12-01)
Ficha de persona rediseñada. Arriba, el estado en etiquetas (activo, verificado, bloqueado). Verificado, Activo y Portal nuevo pasan a interruptores (cada cambio sigue pidiendo confirmar). Editar perfil y la asignación de compita quedan en su sección, y Bloquear y Eliminar cuenta van juntos al final, en rojo, bajo «Acciones delicadas». El contacto sube antes de las acciones.

## 1.4.5-beta.1 (2026-12-01)
Eliminar cuentas en lote. En Personas, el administrador marca casillas (clientes o compitas, máximo 25 del mismo tipo) y elimina con una sola confirmación. Cada cuenta se elimina con la misma función y las mismas reglas que la individual, queda anotada por separado, y al final se muestra cuáles no se pudieron y por qué (por ejemplo, un compita con visitas abiertas). Eliminar una cuenta ya no pide escribir ELIMINAR: basta confirmar.

## 1.4.4-beta.1 (2026-12-01)
Ficha de persona más simple. El administrador ve el correo y el teléfono al abrir la ficha, sin pulsar nada; se anota una sola vez cada 30 minutos por persona (antes, una por dato). El colaborador sigue con botón y motivo. Los botones de la cuenta (bloquear, editar, desactivar, eliminar...) pasan a un tamaño más chico y se ven todos a la vez.

## 1.4.3-beta.1 (2026-12-01)
Ver como…: en Más, el equipo busca a un cliente o a un compita por nombre y ve el sistema desde su lado, solo lectura. El cliente abre su portal en vista previa; el compita, su perfil con solicitudes y visitas recientes, sin teléfono ni correo. Cada apertura queda en el registro de accesos (una vez cada 30 minutos por persona).

## 1.4.2-beta.1 (2026-12-01)
Interruptor para ocultar los perfiles de compitas de demostración. En producción había 43 compitas marcados como demostración (datos ficticios) y 42 estaban activos y verificados: todo cliente que entraba al marketplace los veía (solo había 1 compita real activo) y podía pedirles una entrevista, que nunca llegaría a una persona. Ahora el ajuste `mostrar_demos` (Más, Ajustes, grupo Seguridad y datos; reservado al administrador) controla si se enseñan: apagado por defecto (0), se ocultan en el marketplace (`/compitas` y `getCompitasActivas`), en el perfil individual (`getCompitaById`), en el formulario de solicitud (`/solicitar`) y el servidor rechaza pedirles una entrevista, contratación o mandado (409 «no está disponible por ahora»); encendido (1) todo vuelve a funcionar como antes, para una demostración. Si el ajuste no se puede leer, se ocultan. No borra ni cambia ningún dato y el equipo ve lo mismo en el panel (que ya los excluía). Antes los demos estaban además exentos de la regla de 2 horas libres; esa exención sigue, pero solo cuando se muestran. Pendiente aparte: poner la marca `__es_produccion__` en los ajustes de producción (el script de siembra de la demo se niega a correr si existe; hoy solo lo protege la revisión de la dirección). Prueba 144.
## 1.5.0-beta.1 (2026-11-25)
CMC fase 2A: lectura real del CMC en el panel (preparada; se activa al instalar la API, ver `docs/cmc/api-panel.md`).
1. **Operación real con los datos del CMC original** (solo administradores, decidido en el servidor): todos los aspirantes de la hoja 03 por etapa, con el diseño aprobado (banda de indicadores, stepper de 6 pasos, tabla con búsqueda y paginación de 50). Filtros, búsqueda, página, ficha y pestaña en la dirección (`cf_etapa`, `cf_q`, `cf_pag`, `cf_id`, `cf_tab`).
2. **Ficha real** (`cf_id=COM-…`): requisitos de habilitación tal como los calcula el CMC, ficha, estado operativo, preentrevista, entrevistas, verificaciones, onboarding, disponibilidad y cobertura, alertas e historial (hoja 17). Se muestra lo que llega, sin inventar campos; la próxima acción se rotula «orientativa».
3. Separación: los duplicados confirmados y los perfiles de prueba no cuentan como aspirantes; la etapa vacía sale como «Sin etapa» (no se inventa). Las demos siguen solo en Demostración.
4. Canal: `docs/cmc/api-panel.gs` (API de lectura para el Apps Script, firmada con HMAC-SHA256, hora, nonce de un solo uso, tope por minuto e interruptor) y `lib/cmc-api.ts` (cliente del servidor; caché de 60 s para la lista y 30 s para la ficha). Teléfonos, correos, documentos, direcciones y enlaces se borran en Apps Script y otra vez en la web.
5. Sin la API configurada, el panel muestra la vista anterior. En un deploy preview sin API se usa una fuente sintética (COM-9xxx, personas ficticias) para revisar la pantalla. Clarity no graba el texto de la vista real (`data-clarity-mask`).
6. Revisión visual (375, 768 y 1280 px, fuente sintética): la tabla de columnas aparece desde 1024 px (a 768 el nombre quedaba cortado; por debajo cada fila es una tarjeta); plurales correctos («1 duplicado confirmado»); con la fuente sintética ya no dice «Leído del CMC» sino «Datos inventados»; las pestañas de la ficha no muestran una barra vertical; nombres legibles para los campos del CMC («Etapa de selección», «Bloquea asignaciones»…); la fuente sintética tiene 120 aspirantes para poder probar la paginación.
7. **Privacidad de la analítica:** al integrar main (25-nov) se adoptó su implementación, hecha en paralelo en 1.3.42 y 1.3.43 (`components/ScriptsAnaliticos.tsx`, `lib/analitica-rutas.ts`, permiso previo de cookies). Se retiraron `components/Analitica.tsx` y `lib/analitica.ts` de esta rama. De lo nuestro quedan:
    - Meta no sigue sola la navegación interna (`fbq.disablePushState`), así que no cuenta una visita a `/panel` o `/portal` antes de que la medición se detenga; las visitas entre páginas públicas se cuentan a mano.
    - Clarity no graba los formularios públicos ni el chat (`data-clarity-mask`).
    - El evento `chat_message` no envía el texto.
    - La búsqueda del CMC no va en la dirección.
    - Los errores del CMC solo se registran como códigos.

    Pruebas 121 y 137.
8. **API de lectura en un proyecto de Apps Script independiente** (2026-11-18/19): el proyecto del CMC tiene un `doGet` que sirve la V2 y más de cien funciones públicas, así que una implementación anónima suya expondría la V2. La API vive en «CMC · API de lectura del panel» con solo tres archivos (`docs/cmc/api-lectura/`: `ApiPanel.gs` sin `doGet`, `HojaSoloLectura.gs` sin métodos de escritura y la copia literal de 30 funciones de lectura del CMC), el único permiso `spreadsheets.readonly` (lectura con la API de Sheets) y huellas por función comprobadas contra el CMC (`HUELLAS_REGLAS_CMC`). Publicada apagada; conexión solo en Deploy Previews. Detalle, paridad con la V2, pruebas y reversión en `docs/cmc/api-panel.md`.
9. Prueba 120: ejecuta la API de Apps Script en una caja de arena con hojas sintéticas (firma, rechazos, minimización, sin escrituras), el cliente, la clasificación y el permiso. Sin migración. Diseño de la fase 2B (acciones) en `docs/cmc/api-panel.md`, sin activar.
10. **Prueba de integración real** (2026-11-24, API activa solo para Deploy Previews):
    - Rechazos comprobados.
    - Cifras contrastadas con la hoja 03.
    - Fichas de todas las etapas con las reglas de la V2.
    - Sin datos personales.
    - Sin escrituras en la hoja.
    - Demostración aislada.

    Corregido durante la prueba:
    - **Cuota de Sheets:** cada petición hace 2 lecturas por lotes (antes, 2 por hoja). Si Google limita, la API responde `limite_google` con un mensaje claro.
    - **Requisito «Referencia verificada»:** el filtro de privacidad ya no lo borra.

    Resultados en `docs/cmc/api-panel.md` §7.
11. **Conciliación automática de la hoja 03 con el panel** (2026-11-25, solo lectura). `docs/cmc/conciliacion/Conciliacion.gs` lee las hojas 03, 08 y 11 con lógica propia, sin pasar por el panel. Las 15 categorías coinciden con el panel código por código (huella SHA-256 de cada lista):
    - 1008 filas, 1006 códigos únicos y 2 repetidos;
    - 137 duplicados y 3 pruebas;
    - 866 aspirantes;
    - cada etapa.
12. **Corregido: «Requieren atención» omitía 64 registrados con la preentrevista completada.** El panel buscaba «respond» en el estado, pero el CMC escribe «Formulario completado», que es el mismo criterio que usa su cola de entrevistas. Ahora cuentan como «revisar y decidir si se preselecciona». La cifra pasa de 318 a 382, sin esperas normales ni perfiles excluidos. Los datos sintéticos usan ahora los valores reales del CMC. Prueba 120.
13. Integración con main (1.4.1-beta.1): la rama queda al día y sin conflictos.
14. **INC-003** (producción no compilaba desde `main@0da369e`): lo corrigió Juan en `main` (`3685e98`, `3c1b16e`). Esta rama adopta su arreglo sin duplicarlo y agrega la prueba 144, que impide que un componente del navegador arrastre `lib/supabase-server.ts`. Detalle en `docs/incidentes.md`.

## 1.4.1-beta.1 (2026-11-26)
Integración: la rama de trabajo (versiones 1.3.9 a 1.3.48, todo lo de los últimos días) se junta con `main` (1.4.0, el panel «Sistema de Confianza» de Luis). Los números de versión de las dos líneas se cruzaron (1.3.x contra 1.4.0): esta es la primera que las contiene a las dos, por eso salta a 1.4.1 y no repite. Sin cambios de código propios: solo se resolvieron los choques de archivos compartidos (versión, historial, configuración de Next, entrada del manual y la página del panel).

## 1.3.50-beta.1 (2026-12-02)
Acuerdo de vinculación del compita y pantalla Más, Contratos (segunda entrega de los contratos electrónicos). MIGRACIONES APLICADAS EN PRODUCCIÓN con el MCP de Supabase sobre `compaz-prod` (us-east-1), ambas verificadas: `contratos_aceptados` (tabla solo de inserción, con RLS y sin permisos para anon ni authenticated, y el disparador que impide editar y borrar) más `usuarios.contrato_exento`, y `compitas.acuerdo_exento` y `compitas.acuerdo_version`; los 16 clientes existentes y los compitas existentes quedaron exentos. Archivos: `20261202_contratos_aceptados.sql` y `20261202b_acuerdo_compita.sql`. Decisiones del 2026-12-02: el compita acepta DESPUÉS de que el equipo lo aprueba, con un enlace firmado (`/acuerdo?t=...`, vence a los 7 días, sin guardar nada en la base: se valida con la firma, `lib/links.ts`); el aviso de verificación por Telegram (o correo) lo trae y ya no dice «ya apareces» hasta que acepte. Mientras no acepte la versión vigente: no sale en el listado ni en el mapa, su perfil no se muestra, no recibe solicitudes y no se le agendan visitas nuevas (`acuerdoAlDia` en `lib/contratos.ts`, aplicado en `lib/compitas.ts`, `app/api/solicitudes`, `lib/solicitudes.ts` y `lib/visitas.ts`). La pantalla de lectura es un componente compartido por cliente y compita (`components/contrato/LecturaContrato.tsx`). Más, Contratos (`/panel?sec=mas&mas=contratos`, permiso `monitorear`): quién aceptó, quién no y quién aceptó una versión anterior, por clientes y por compitas, sin teléfonos ni correos; el botón «Enviar enlace» (permiso `cuentas`, ruta `/api/admin/enviar-acuerdo`) le manda otro enlace a un compita aprobado. Entrada nueva en el manual. Dos ajustes nuevos con valores PUESTOS POR EL SISTEMA sin que nadie los decidiera, a confirmar: `contrato_meses_datos_compita` (12, confirmado el 2026-12-02) y `contrato_meses_no_contratar` (6, que sirve a los dos contratos). El acuerdo del compita NO fija un plazo de pago, a propósito. LÍMITES CONOCIDOS: el Anexo de Condiciones del compita (su tarifa por hora) no existe todavía en el sistema, así que la constancia guarda `tarifa_hora_usd: null`; no hay copia por correo de la aceptación; la pantalla `/acuerdo` y Más, Contratos no se vieron en el navegador. Texto legal provisional, pendiente del abogado (ver `docs/contratos/`). Prueba 145 (19). La prueba 56 sigue fallando por `app/page.tsx` y `DashboardMockup.tsx`, que no se tocaron aquí.

## 1.3.49-beta.1 (2026-12-02)
Contrato electrónico del cliente (primera entrega: el cliente; el acuerdo del compita queda para la siguiente). Decisiones del 2026-12-02: el cliente NO ve el contrato hasta pagar; el orden es pagar, ficha, contrato, agendar, y sin contrato aceptado no se agenda (guardia en el servidor, no solo en la pantalla). Cada versión nueva del contrato exige una aceptación nueva. Lo nuevo: (1) tabla `contratos_aceptados`, solo de inserción (un disparador impide editar y borrar), con versión, hash del texto, copia del texto mostrado con los números ya rellenados, anexos de datos y de plan, fecha, IP, navegador y sesión; migración `20261202_contratos_aceptados.sql`, SIN APLICAR todavía (también agrega `usuarios.contrato_exento` y deja exentos a los clientes que ya existen: los contratos rigen desde ahora). (2) `lib/contratos.ts` (texto, hash, quién debe aceptar, constancia) y `lib/contratos-texto.ts`, GENERADO desde `docs/contratos/contrato-cliente-v1.1-borrador.md` con `node scripts/generar-texto-contratos.mjs` (se edita el borrador y se regenera). `CONTRATO_CLIENTE_VERSION` es `1.1-provisional` y sube SOLO con un cambio de fondo. (3) Dos ajustes nuevos: `contrato_tope_usd` (150, provisional para la prueba piloto) y `contrato_meses_no_contratar` (6, valor puesto por el sistema sin que nadie lo decidiera: confirmar). (4) Ruta `/api/contrato` (GET texto y estado, POST aceptar) y pantalla `/contrato` (no indexada; hay que llegar al final del texto para marcar la casilla). (5) Estado nuevo `contrato` en el portal (paso Ficha, después de la ficha y antes de agendar). (6) Guardia en `PUT /api/visita/fecha` y en la siguiente visita (`contrato_pendiente`). (7) Una línea en la pantalla de pago avisa del contrato, con enlace para leerlo, sin casilla. NO HECHO: la copia de la aceptación por correo al cliente, el acuerdo del compita, y que el panel muestre quién aceptó. TEXTO LEGAL PROVISIONAL: las cláusulas 8, 11 y 12 y las que dependen de la ley (independencia del compita, retenciones de ISLR, socorro, arbitraje) esperan al abogado; ver los borradores en `docs/contratos/`. La prueba 56 (colores sueltos) ya fallaba antes de este cambio por `app/page.tsx` y `DashboardMockup.tsx`, que no se tocaron aquí. Prueba 144 (18).

## 1.3.48-beta.1 (2026-11-25)
Seguridad, a partir de una revisión del sistema (4 puntos). (1) CERRADA la tabla de invitaciones de compitas: `onboarding_tokens` tenía una política «todos pueden todo» (rol público, `using true`) y permisos de tabla para el rol anónimo, así que cualquiera con la llave pública de Supabase (la del navegador) podía leer las invitaciones vigentes y crearse una propia para registrarse como compita sin invitación. Se comprobó leyéndola como anónimo. Migración `20261124_cerrar_tokens_anon.sql`, YA APLICADA en producción (quita la política y los permisos de `anon` y `authenticated` sobre `onboarding_tokens` y `compita_edit_tokens`; el servidor usa la llave de servicio y no se ve afectado) y verificada: el anónimo ya no lee ni crea, el servidor sí. (2) SEGUNDO FACTOR para quien entra al panel (administradores y colaboradores) con una aplicación autenticadora (código de 6 números cada 30 segundos), usando el MFA de Supabase. Página `/seguridad/segundo-factor` (registra el autenticador con QR o clave, o pide el código si ya existe), con acceso desde Más, Estado, «Seguridad de tu cuenta». La lógica está en `lib/mfa.ts`: lee del token que Supabase firmó el nivel de la sesión (`aal2` = correo y autenticador) y cuándo se verificó el autenticador por última vez. INTERRUPTOR: la variable `ADMIN_MFA=obligatorio` (en Netlify) lo vuelve obligatorio en las páginas del panel y en TODAS las rutas `/api/admin` (403 con un mensaje que dice qué hacer). Sin la variable todo funciona como antes y cada persona puede registrar su autenticador: se activa en ese orden para no dejar a nadie fuera. (3) Las acciones que no se pueden deshacer piden además una confirmación de hace menos de 15 minutos: anular un pago, eliminar cliente, eliminar compita y cambiar el equipo (`requierePermiso(permiso, { peligrosa: true })`). Un token ilegible se trata como no confirmado. Pendiente: encender `ADMIN_MFA`, comprobar que el MFA está habilitado en Supabase (Auth, Multi-Factor), la duración de la sesión de administrador (configuración de Supabase) y las cookies `httpOnly` (cambio de fondo, se deja para después). Prueba 143.

## 1.3.47-beta.1 (2026-11-20)
Seguimiento de bienestar rediseñado: ocupa una fracción del espacio, evita el scroll y queda listo para muchas visitas. Antes eran cuatro tarjetas grandes una debajo de otra, más la escala de referencia, y un 5/5 se veía igual que otro 5/5. Ahora: (1) un resumen general arriba (promedio con coma, «Muy bien / Bien / Regular / Necesita atención» y si subió, bajó o quedó igual respecto a la visita anterior); (2) las cuatro notas en 2 por 2 (4 en fila en pantallas anchas), cada una con su flecha y una línea de las últimas visitas; (3) una rejilla de colores de las últimas 8 visitas (4 filas por 8 columnas, cada cuadro con su descripción y un toque que dice fecha, nota y palabra); (4) una frase automática de lo que más cambió («Participación pasó de 2 a 5 en 8 visitas», solo con 3 visitas o más y un salto de 2 puntos); (5) las novedades escritas, con fecha, de la más nueva a la más vieja; (6) el gráfico completo de líneas detrás de «Ver evolución completa» (SVG propio; cada línea se distingue por su trazo y su marca, no solo por el color). La escala de referencia pasó a un ⓘ. Con menos de 3 visitas se dice «Con la próxima visita empezaremos a ver cómo evoluciona» en lugar de dibujar gráficos vacíos. Las palabras del resumen y sus cortes (4,5 / 3,5 / 2,5) son una propuesta, fáciles de cambiar en `lib/bienestar.ts`. La lógica vive en `lib/bienestar.ts` (pura) y las pantallas son `components/ui/SeguimientoBienestar.tsx` y `GraficoEvolucion.tsx`, hechas con los tokens (sin colores sueltos, se bajó la línea base). No cambia la base de datos. Pendiente de revisar en pantalla a 375, 768 y 1280 px. Prueba 142.

## 1.3.46-beta.1 (2026-11-19)
Sin al menos 2 horas libres por semana no hay perfil de compita (entrega 3 de 3). Las horas libres son lo único que el cliente puede elegir para su entrevista; sin ellas el sistema no tiene nada que ofrecerle. Ahora el perfil mínimo es descripción, al menos un servicio y 2 horas libres por semana (`lib/compita-perfil.ts`: `horasLibresSemana` junta las franjas por día, así las solapadas no cuentan doble). Eso cierra tres puertas a la vez: no se activa Telegram, no se puede verificar y el panel lo marca como «Pendiente» si le falta el perfil. Además: el registro y la edición por enlace exigen el mínimo con un mensaje que explica para qué (el equipo, al crear un perfil a mano, queda exento y la persona lo completa por su enlace); el marketplace solo lista a quien tiene 2 horas (los de demostración quedan exentos); si un compita acepta una solicitud y ya no le queda ninguna hora libre en 14 días, Telegram se lo dice en el momento con el botón «Cambiar mis horas»; y la tarjeta «Elige tu horario» del cliente trae el botón «No hay horas que me sirvan», que abre un aviso al equipo (el mismo de «pedir ayuda», una vez por hora). Las pantallas de registro y de edición avisan del mínimo antes de guardar. Efecto conocido en producción: al 19-nov, de 44 compitas activos 31 tenían horas cargadas; los demás dejan de aparecer hasta que las carguen y NO se les avisó (queda como decisión de Juan enviarles el aviso por Telegram con el botón de horas). Pruebas: 141; la prueba del perfil mínimo (109) se reescribió y los datos de prueba de varios archivos ahora traen horas.

## 1.3.45-beta.1 (2026-11-19)
Se borra el camino viejo de las horas por texto libre (entrega 2 de 3). Quitado: el formulario del marketplace donde el cliente proponía hasta 3 horas a mano (la ventana del compita queda con «Solicitar entrevista», «Contratar directo» y «Mandado»), la ruta `proponer-reagendado` y el formulario de la página `/reagendar` (que ahora solo confirma «cambiar la hora» y lleva a elegir entre las horas libres; si el enlace no es de ese modo dice que ya no sirve), la captura en Telegram del texto con horarios, la parte del proceso nocturno `cierre-rechazo` que recordaba y cerraba esas sugerencias (queda solo el cierre de solicitudes sin respuesta a las 24 y 72 horas), las funciones `iniciarReagendadoPorCompita` y `guardarSlotsReagendado`, la rama de «el compita reagenda la llamada» que pedía escribir horarios (ahora solo el modo de horas libres; lo demás responde 410) y la tarjeta `horarios_sugeridos` del portal con su estado. Con esto también desaparece el pendiente de seguridad nº 5 de `CLAUDE.md` para `iniciarReagendadoPorCompita`. Se mantiene a propósito, solo por compatibilidad: la API de solicitudes todavía acepta el formato viejo con horas propuestas (nada de la web ni de Telegram lo usa) y el aviso de nueva solicitud con botones de hora para esas solicitudes; se quitan cuando las pruebas que las usan pasen al formato nuevo. La columna `mensaje_compita_reagendar` de la base queda sin usar (no se toca la base). Pruebas: 140; se actualizaron 04, 21, 57 y 130, y se bajó la línea base de colores.

## 1.3.44-beta.1 (2026-11-19)
Las horas de la entrevista se acuerdan SOLO con las horas libres del compita; ya no hay texto libre (entrega 1 de 3). Antes, si el compita no podía, Telegram le pedía escribir otras horas y el cliente tenía que acordarse de ellas y volver a escribirlas en un formulario. Ahora: (1) «No puedo» (por Telegram o por el enlace web) cierra la solicitud, el cliente se entera al instante por campana y correo («X no puede atender tu solicitud», con el botón para ver otros compitas; plantilla `solicitud_rechazada_cliente`) y el compita ya no escribe nada. (2) Para ofrecer otras horas, el compita usa `/horas` o el botón «Cambiar mis horas» (que sale al rechazar una solicitud o una hora): un enlace de un solo uso al perfil que baja directo a la sección de horas. (3) Al guardar horas nuevas, los clientes que esperaban para elegir hora (solicitud aceptada, sin hora, en el modo de horas libres) reciben un aviso en la campana y por correo («X actualizó sus horas. Elige la tuya», plantilla `horas_actualizadas`, `lib/horas-nuevas.ts`), una sola vez por cambio. (4) El enlace viejo de «reagendar con texto» (`reagendar-compita` para solicitudes con horas propuestas a mano) deja de valer (410). Quedan para la entrega 2 los restos del camino viejo (formulario del marketplace, página `/reagendar`, `proponer-reagendado`, la captura del texto en Telegram, la limpieza nocturna de sugerencias, la tarjeta `horarios_sugeridos`) y para la 3 el mínimo de 2 horas libres por semana para tener perfil. Pruebas: 139, y se actualizaron 03, 05 y 08.

## 1.3.43-beta.1 (2026-11-18)
Aviso de cookies con permiso previo. Antes, Clarity, Google Analytics y Meta se cargaban para todo visitante sin preguntar; ahora (en las páginas públicas donde se mide, `lib/analitica-rutas.ts`) NO se carga ninguno hasta que la persona acepte. El aviso (`components/AvisoCookies.tsx`) sale abajo mientras no haya decisión, con dos botones iguales («Solo las necesarias» y «Aceptar», cada uno con su ⓘ) y un enlace a la política. La decisión se guarda en el navegador (`lib/consentimiento.ts`, sin tocar nuestra base), caduca al año y se vuelve a preguntar si cambia la versión; si el navegador no deja guardar, se recuerda mientras la pestaña siga abierta. Si la persona retira el permiso, los scripts ya cargados reciben la orden de parar. En `/privacidad` hay una sección nueva «Cookies y medición» (enlace `#cookies`) que dice qué se mide y con quién, con botones para cambiar la decisión o borrarla; la sección se marca como «provisional, pendiente de revisión legal». La medición de velocidad propia (`/api/vitals`) no usa cookies ni identifica a nadie y no pide permiso. Pendiente: revisión legal del texto y de los plazos; probarlo en pantalla (primera visita, aceptar, rechazar, cambiar). Prueba 138.

## 1.3.42-beta.1 (2026-11-18)
Los scripts de medición de terceros (Microsoft Clarity, Google Analytics y el píxel de Meta) se cargaban en TODAS las pantallas, incluidos el portal del cliente, el panel y los enlaces con token (Clarity graba la pantalla; ahí se ven datos de la familia y de su salud) y hacían más lenta cada página. Ahora solo cargan en las páginas públicas de presentación (`/`, `/privacidad`, `/se-compita`; `lib/analitica-rutas.ts`), con una lista de lo PERMITIDO: una pantalla nueva queda sin medición hasta que se agregue. Los pone `components/ScriptsAnaliticos.tsx`, que mira la dirección; si alguien ya los tenía cargados y pasa a una pantalla privada sin recargar, se les pide parar (mejor esfuerzo; al iniciar sesión el servidor redirige y la página se carga de nuevo). Turnstile (captcha) no cambia. Pendiente: aviso de cookies con permiso previo y actualizar `/privacidad` (texto legal, revisión humana). Prueba 137.

## 1.3.41-beta.1 (2026-11-18)
La tarjeta de llegada del portal (`LlegadaVisita`, foto de llegada y «nadie abre») consultaba cada 30 segundos aunque la pestaña estuviera oculta. Ahora solo consulta con la pestaña a la vista y, al volver, consulta de inmediato; menos datos y menos servidor en el celular. Queda sin tocar `VisitasSection`, que pertenece al dashboard viejo (ya redirige al portal) y no se usa. Prueba en 136.

## 1.3.40-beta.1 (2026-11-18)
Medición de la velocidad que viven los usuarios reales (cuarta tarea de velocidad). Sin esto todo lo demás era adivinar. `MedirVelocidadReal` (en el diseño general) mide en el navegador de cada persona las 5 métricas de Google (LCP, INP, CLS, FCP, TTFB) y las manda, una vez al salir de la pantalla, a `/api/vitals`. La ruta es estricta: máximo 4 KB, solo las métricas conocidas, números sanos, la dirección reducida a su primer tramo (nunca enlaces con token), tope de 120 señales por hora por conexión, no guarda IP ni usuario y siempre responde 204. Se guardan en la tabla nueva `web_vitals` (migración `20261118_web_vitals.sql`, SOLO AGREGA, **sin aplicar**: la aplica Juan) y se borra lo de más de 30 días en la limpieza diaria. En Más, Estado, Velocidad hay un botón «Ver velocidad de los usuarios»: el valor que alcanzan 3 de cada 4 personas (percentil 75, como mide Google) con «Bien / Mejorable / Lento», aparte las conexiones lentas (3G o peor) y las 5 pantallas que más tardan. Todo tolera que la tabla aún no exista: no rompe nada y el panel lo dice. Ruta `velocidad-real` registrada con permiso `raiz`. Prueba 136.

## 1.3.39-beta.1 (2026-11-18)
Las fotos se reducen en el teléfono antes de subirlas (tercera tarea de velocidad). Un celular saca fotos de 3 a 8 MB; con datos lentos tardaban minutos en subir y a veces fallaban a medio camino. `reducirFoto` (`lib/reducir-foto.ts`) las baja a 1600 píxeles de lado (1000 en la foto del cliente) y las comprime a WebP (o JPEG si el navegador no escribe WebP): unos 150 a 400 KB. Una foto ya liviana y chica no se vuelve a comprimir. Si algo falla devuelve la original, así que nunca bloquea la subida. Se usa en la edición del perfil del compita, el registro del compita, el formulario del equipo y la foto del cliente (que tenía su propia copia del código, ya unificada). Redibujar la foto además deja atrás sus metadatos; el servidor la vuelve a limpiar igual (1.3.38). Prueba 135. Pendiente de probar en un celular real con red lenta.

## 1.3.38-beta.1 (2026-11-18)
Fotos sin metadatos (segunda tarea de velocidad y, sobre todo, de privacidad). Hallazgo: ninguna ruta de subida quitaba los metadatos de las fotos; las de perfil de los compitas son PÚBLICAS y un JPEG de celular lleva dentro la ubicación GPS, el modelo del teléfono y la fecha. Ahora, al recibir una foto (perfil del compita por el enlace y por el registro, subida del equipo y fotos privadas de la visita), `limpiarImagen` (`lib/imagen.ts`) la gira según su orientación, la reduce a 1600 píxeles como máximo, la pasa a WebP y descarta los metadatos; una foto de 5 MB queda en unos cientos de KB. Si la imagen no se puede procesar, un JPEG igual pierde sus metadatos a mano; y si tampoco, se guarda como llegó (como antes). Se agrega `sharp` como dependencia declarada (antes solo venía dentro de Next) y se marca como externo en el empaquetador de pruebas. Las fotos ya guardadas NO se limpian: siguen con sus metadatos hasta que se reemplacen (ver el pendiente). Prueba 134.

## 1.3.37-beta.1 (2026-11-18)
Fotos de compitas optimizadas (primera tarea de velocidad). Las fotos redondas (marketplace, perfil público, visitas del portal, pago) se bajaban en su tamaño original, de hasta 5 MB, para mostrarse en 32 a 80 píxeles. Ahora pasan por el optimizador de imágenes de Next (`components/ui/FotoRedonda.tsx`): AVIF o WebP según el navegador, al tamaño exacto y con caché de 30 días. La foto subida no se toca: se convierte al verla, una vez por tamaño. Se autoriza solo el almacenamiento público de Supabase, con la dirección sacada de `NEXT_PUBLIC_SUPABASE_URL` (como la CSP). Quedan sin optimizar a propósito: la foto de llegada y las del chat (privadas, se sirven por la API), el panel del equipo y el dashboard viejo (ya redirige al portal). Prueba 133. Pendiente de medir con red lenta en el celular.

## 1.3.36-beta.1 (2026-11-18)
Auditoría de huecos, hallazgo 6: cuatro avisos que solo existían como correo o como tarjeta del portal ahora también suenan en la campana (y encienden el círculo rojo): «Tu llamada con X está confirmada: día y hora» (una por hora; si cambia, vuelve a sonar), «X no pudo coordinarse contigo / no pudo responder tu solicitud, elige a otro» (cierre automático de solicitudes), «Tu compita está lista: X» (asignación del equipo) y «Ya pasó un mes de tu plan, es hora de renovarlo». Todos informativos, una sola vez por hecho (`novedadInformativa` en `lib/novedades.ts`). El «perfil verificado» de la auditoría es un correo al compita, no al cliente: no aplica. Correos sin cambios.

## 1.3.35-beta.1 (2026-11-18)
Con compita pero sin plan activo (por ejemplo, tras anular un pago) el portal seguía diciendo «Agenda tu próxima visita». Ahora muestra «No tienes un plan activo» con el botón «Elegir un plan» (estado nuevo `sin_plan`). El caso «plan agotado» (ya tenía plan y se le acabaron las visitas) no cambia. Pendiente de mirar en pantalla.

## 1.3.34-beta.1 (2026-11-18)
Al anular un pago, el equipo puede decidir si avisa al cliente: casilla «Avisar al cliente por correo y en su portal» (marcada por defecto). Se desmarca en un error de captura (por ejemplo, un registro duplicado) para no confundirlo. Si se desmarca, queda en el historial como `pago_anulado_sin_aviso` con quién lo decidió. La anulación en sí siempre queda registrada.

## 1.3.33-beta.1 (2026-11-18)
Auditoría de huecos, hallazgo 5: cuando el compita cambiaba la hora de la entrevista, el portal mostraba «X aceptó. Elige tu horario», como si nada hubiera cambiado. Ahora, si el compita reagenda una entrevista con horas libres, la reserva queda «rechazada» y el portal muestra «X no puede a esa hora» (estado `horario_rechazado`, que ya existía); si lo pide el cliente, solo se libera como antes. Cuando el compita reagenda por el camino de horarios escritos (el que termina en «X te propone otros horarios»), el cliente además ve en la campana «X necesita cambiar la fecha de la llamada. Te enviará otros horarios.». Limitación conocida: entre ese aviso y que el compita escriba los horarios, la tarjeta del portal sigue diciendo «Busquemos a otro compita».

## 1.3.32-beta.1 (2026-11-18)
Auditoría de huecos, hallazgo 4: cuando el equipo anulaba un pago, el cliente no recibía nada y su plan desaparecía sin explicación. Ahora recibe un correo («Anulamos el registro de tu pago», con el monto y qué era, sin el motivo interno, y el correo de ayuda) y un aviso en la campana del portal. Aviso nuevo `pago_anulado`. Una segunda anulación del mismo pago no avisa otra vez. Pendiente conocido: el portal sin plan sigue mostrando «Agenda tu próxima visita» en lugar de pedir un nuevo pago (ver auditoría).

## 1.3.31-beta.1 (2026-11-18)
Auditoría de huecos, hallazgo 3: cuando la llamada de la entrevista se cortaba y el compita la retomaba con una sala nueva, el enlace llegaba solo por correo; el portal ya había pasado a «¿pudiste hablar?» o «¿contratas?» y el botón de entrar desaparecía. Ahora el portal vuelve a mostrar «Entrar a la entrevista» durante los 40 minutos que dura la sala nueva (se sabe por la marca de reconexión `recon:<solicitud>`), suena la campana («X quiere retomar la llamada. Entra ahora.») y se mantiene el correo. Si el cliente es quien retoma, no se avisa a sí mismo. Prueba 132.

## 1.3.30-beta.1 (2026-11-18)
Auditoría de huecos, hallazgo 2: cuando el compita pedía una videollamada durante la visita, el correo decía «entra a tu portal para conectarte», pero el portal solo sonaba si ya estaba abierto en ese instante. Quien entraba después, desde el correo, no veía nada. Ahora el portal, al cargar, muestra la tarjeta «X te está llamando» con el botón «Contestar la llamada» (estado `compita_llamando`) mientras la llamada sea reciente (15 minutos) y la sala siga abierta; si cuelgan, desaparece. El aviso en vivo además refresca el portal. Prueba 132.

## 1.3.29-beta.1 (2026-11-18)
Auditoría de huecos, hallazgo 1: cuando el compita reagenda una visita (imprevisto), el cliente solo se enteraba por correo; el portal decía «Elige cuándo visita X» sin explicar nada. Ahora el portal muestra la tarjeta «X necesita cambiar la fecha» (estado `visita_reagendada_compita`, que se va al proponer una hora nueva o al pasar 72 h), suena la campana y el chat de la visita deja «Visita reagendada: X necesita cambiar la fecha del …». El correo sigue como respaldo.

## 1.3.28-beta.1 (2026-11-18)
El chat de la visita muestra en qué etapa va. Antes era una conversación continua sin marcas. Ahora aparecen avisos de estado entre los mensajes: «Visita agendada: día, horario» (al confirmar el compita la hora), «Visita iniciada» (al confirmar el cliente la llegada o arrancar sola) y «Visita terminada». Se guardan como un mensaje más con el prefijo `evento::` (origen «admin», sin cambiar la base de datos), una sola vez cada uno (`lib/chat-eventos.ts`, parte pura en `lib/chat-eventos-texto.ts`). No encienden el círculo rojo (ni las marcas internas, que antes sí contaban) y el equipo los ve sin el prefijo en el chat del panel. Prueba 131.

## 1.3.27-beta.1 (2026-11-18)
Hueco cerrado: cuando el compita rechaza las horas pedidas y sugiere otras por escrito, el cliente solo lo veía por correo (y en el dashboard viejo). Ahora el portal muestra una tarjeta («X te propone otros horarios», con el texto ya censurado de contactos y el botón «Agendar con X»), suena la campana y se mantiene el correo como respaldo. La tarjeta desaparece cuando el cliente vuelve a pedirle a ese compita. Estado nuevo `horarios_sugeridos`.

## 1.3.26-beta.1 (2026-11-18)
Los correos «¿Pudiste hablar?» y «¿qué te pareció?» vuelven a salir (el cliente podía cerrar la pestaña del portal sin enterarse) y el portal ahora también los muestra, con botones: tarjeta `confirmar_llamada` («Sí, hablamos» / «No se pudo, elegir otra hora»). Contestar en el portal, en el correo o (el compita) en Telegram cierra la pregunta en todos los canales y el tablero se actualiza solo. Prueba 130.

## 1.3.25-beta.1 (2026-11-18)
Correos: quedan solo los que hacen falta, el resto va al portal o a un resumen (quinta parte de la reducción de textos). Decidido con Juan el 18-nov.
1. «Va en camino» y «llegó» ya no mandan correo: el portal lo muestra y, si el cliente no entró, lo recoge el resumen diario. Siguen instantáneos «nadie abre», «se cerró: nadie abrió» y «ya llegó, confirma el inicio».
2. Resumen diario (7 pm de Caracas, proceso `resumen-diario`, `lib/resumen-diario.ts`): un solo correo con lo que no tuvo correo propio. Solo si hay algo sin ver y el cliente no entró al portal ese día; una vez por día.
3. Fin de entrevista y «¿qué decidiste?»: primero el portal. El correo sale a las 24 h solo si el cliente no lo vio, y es UNO (se quitó el segundo recordatorio de la escalera; si tampoco decide, pasa a una tarea del equipo). La llamada muy corta sigue mandando el correo al instante. «¿Pudiste hablar?» y «¿qué te pareció?» NO se quitan: siguen llegando por correo y además aparecen en el portal (tarjeta nueva `confirmar_llamada`, con «Sí, hablamos» y «No se pudo, elegir otra hora»; ruta `/api/portal/llamada`). Contestar en cualquier canal (portal, correo o Telegram del compita) cierra la pregunta en todos (`cerrarPreguntasDeSolicitud`): el portal deja de mostrarla y el correo diferido pendiente se cancela.
4. Chat: un correo «te escribió» por visita, y otro solo si pasan más de 30 minutos sin que el cliente lea (antes: cada 10 minutos antes de la visita).
5. Compitas: el recordatorio de una solicitud sin respuesta va por Telegram, no por correo (sin Telegram no se les puede contratar).
6. «Visita confirmada» es ahora el resumen del proceso: plan, compita, fecha y hora; el correo de contratación es más corto y avisa que ese correo llegará. Se juntan en uno solo solo cuando coinciden, pero en el flujo actual la hora se acuerda DESPUÉS de contratar, así que son dos correos distintos y cada uno dice lo suyo.
7. Si el correo de las 24 h falla, el equipo recibe una tarea para reenviarlo.

## 1.3.24-beta.1 (2026-11-18)
Mensajes largos de Telegram, más cortos (cuarta parte de la reducción de textos).
1. Medido: 54 de 283 mensajes distintos pasaban de 40 palabras; los peores eran «¡Te contrataron!» (129), «el cliente decidió no continuar» (116) y «Gracias por tu dedicación» (105).
2. Recortados: contratación, decisión del cliente, resultado de llamada, reagendado, «nadie abre», «Edita tu perfil», dirección repetida y cierres de solicitud sin horario. Se mantienen las advertencias de fraude y de no acordar por fuera, en su versión breve (`lib/avisos-seguridad.ts`).
3. Prueba 129: ningún texto de Telegram en las rutas pasa de 70 palabras.

## 1.3.23-beta.1 (2026-11-18)
Correos del cliente: menos y más cortos (tercera parte de la reducción de textos).
1. Medido (correos reales de las pruebas): un cliente recibía unos 11 correos hasta su primera visita. El «trío» de la llamada (confirmada, empieza a las…, link de acceso) eran en realidad DOS normales más uno que solo manda el equipo a mano, así que ese no se junta.
2. «Llegó con tu familiar»: ya no sale cuando el cliente confirma él mismo la llegada (acababa de pulsar el botón y el portal ya lo muestra). Sigue saliendo cuando la visita arranca sola porque no confirmó (aviso-inicio-visita). «Ya llegó, confirma el inicio» no cambia: es el aviso importante.
3. «Te escribió en Compaz»: durante la visita llega UN solo correo por visita (antes uno cada 10 minutos; el portal muestra los mensajes y las fotos en vivo); antes de la visita sigue siendo uno cada 10 minutos. El correo dice «Verlo en mi portal» y apunta al portal nuevo.
4. Bienvenida del cliente: de 227 a unas 65 palabras (3 pasos, el botón, la vigencia del enlace, el aviso de fraude y el correo de ayuda).
5. El lema «Compaz, cerca aunque estés lejos» sale de los 30 correos y mensajes transaccionales (queda en la landing).
6. Advertencias de seguridad, cortas y comunes: el aviso de 49 palabras de los correos de seguimiento pasa a la frase común de contacto por fuera; los textos por defecto de Ajustes pasan de 46 a 28 palabras (fraude del cliente), de 37 a 25 (fraude del compita) y de 30 a 24 (contacto detectado en el chat). Si ya cambiaron estos textos en Ajustes, sus textos propios se respetan.
7. Prueba 128 (presupuestos y comportamiento). Pendiente: los mensajes largos de Telegram («¡Te contrataron!», «decidió no continuar», «Gracias por tu dedicación») y la prueba general de presupuestos. Sin migración.

## 1.3.22-beta.1 (2026-11-18)
Inscripción del compita: el formulario de registro y su pantalla de activación son más cortos (segunda parte de la reducción de textos).
1. Formulario: de 366 a 267 palabras visibles por defecto (la guía de cómo grabar y subir el video ya estaba plegada y no cuenta). Los textos de ayuda bajo cada campo pasan a una frase corta («Solo lo ve el equipo, nunca las familias.», «Aquí te llega el código para activar Telegram.»…). Se quitaron las repeticiones (la lista de ejemplos de habilidades salía dos veces) y la promesa de «triplicar las probabilidades».
2. Pantalla de después de registrarse: de los bloques «Paso 1 — Descarga Telegram», «Paso 2 — Abre el bot» y la «Alerta de fraude» (unas 130 palabras) a tres pasos (abrir el bot, tocar Iniciar y escribir el nombre, escribir el código), el enlace de descarga para iPhone y Android y la frase corta de fraude (`AVISO_FRAUDE`).
3. Prueba 127: presupuesto de 290 palabras visibles y ayudas de 20 palabras como máximo.
4. NO se vio en pantalla: el formulario exige una invitación válida y crearla escribiría en la base compartida. Hay que mirarlo con un enlace de invitación real. Sin migración.

## 1.3.21-beta.1 (2026-11-18)
Inscripción del compita: correos y mensajes de Telegram mucho más cortos (primera parte de la reducción de textos).
1. Medido antes con los mensajes reales de las pruebas: el compita leía unas 1.300 palabras para inscribirse (formulario 647, correo de bienvenida 322, cinco mensajes de Telegram 305, correo del código 50).
2. Correo de bienvenida: de 322 a 66 palabras. Tres pasos (abrir el bot, tocar Iniciar y escribir el nombre, escribir el código), botón al bot, descargas de iPhone y Android, aviso de notificaciones y de fraude. Se quitaron el «Paso 2: completa tu perfil» (el perfil ya es obligatorio antes de activar Telegram) y la tabla de comandos.
3. Correo del código: de 50 a 39 palabras. Correo para completar el perfil: de 56 a 49.
4. Telegram: el registro pasa de cinco mensajes (305 palabras) a tres (12 + 22 + 39 palabras): pedir el nombre, enviar el código y UNA sola confirmación de activación. Ya no llegan la guía completa ni el «Eso es todo»; la guía sigue disponible con el botón «Menú» y pasó de 109 a 21 palabras de texto más las dos advertencias.
5. Las advertencias de seguridad se QUEDAN y se repiten, pero con dos frases cortas comunes en `lib/avisos-seguridad.ts`: «Compaz nunca te pide claves, dinero ni datos bancarios.» (fraude) y «Mantén todo dentro de Compaz: acordar por fuera viola los términos y puedes perder la garantía.» (contacto por fuera). Acompañan al código, a la activación y a la guía.
6. Prueba 126: presupuestos de palabras (correos máx. 80, 45 y 50; mensajes de Telegram máx. 45; guía máx. 75) para que no vuelvan a crecer.
7. Falta: el formulario de registro (647 palabras) y llevar las dos frases comunes a los demás correos y mensajes. Sin migración.

## 1.3.20-beta.1 (2026-11-18)
Un solo correo con el resumen de la visita, y se califica una sola vez.
1. Antes, al terminar una visita el cliente recibía DOS correos casi iguales: uno al instante («resumen de la visita», con las estrellas) y otro cuando el compita completaba el cuestionario (el reporte, también con las estrellas, y hasta con asunto «Actualización»). Se podía calificar dos veces y la segunda decía «ya calificaste».
2. Ahora, al terminar la visita NO sale ningún correo: solo un aviso en la campana del portal («La visita terminó. Estamos preparando el reporte.»). El cliente recibe UN correo, el resumen completo: la recomendación escrita por IA, los indicadores, lo que anotó el compita con sus propias palabras («Lo que anotó María») y la calificación con estrellas. Sale cuando el compita termina el cuestionario de bienestar.
3. Respaldo: si el compita NO completa el cuestionario, a los 35 minutos de terminada la visita sale el resumen básico (mensajes, fotos y calificación), una sola vez (lo corre el cron `recordatorio-cuestionario`, código en `lib/resumen-visita.ts`). Si el cuestionario se completa, ese respaldo ya no sale. No se revisan visitas de más de 48 horas.
4. Calificar una sola vez: el correo ya no ofrece las estrellas si el cliente ya calificó, y el enlace de una calificación ya hecha dice «Ya calificaste» sin pedir confirmar otra vez.
5. El texto que ve el compita al terminar ya no promete un «resumen básico» a la familia: dice que con el cuestionario la familia recibe su reporte completo.
6. Sin migración. Pendiente (no se tocó): revisar el resto de correos durante la visita (en camino, llegó, inicio de visita) por si se pueden juntar o dejar solo en el portal.

## 1.3.19-beta.1 (2026-11-18)
Portal del cliente en el teléfono: tamaños fluidos y más compactos en pantallas bajas.
1. Medido con los componentes reales en 375×667 (iPhone SE), 360×640 (Android chico), 390×844 (iPhone 14) y 430×932 (iPhone Pro Max): la tarjeta de siguiente paso ocupaba el 59 % de la pantalla en el iPhone SE y el 61 % en el Android chico, y el 37 % en el Pro Max, porque los tamaños eran fijos. El chat gastaba 144 px solo en marco (cabecera 58 y caja de escribir 86).
2. Tamaños fluidos: título de 20 a 24 px y texto de 16 a 18 px según el ancho de la pantalla (antes, 24 y 18 fijos). El botón grande y el texto de los botones también escalan.
3. Modo compacto en pantallas con menos de 760 px de alto: menos relleno en las tarjetas, avatar más pequeño, menos espacio entre bloques y botón de 48 px (56 en las altas).
4. Chat con menos marco en el teléfono: cabecera de 58 a 46 px, caja de escribir de 86 a 70 px, menos relleno en los mensajes, y la cabecera se esconde con el teclado abierto. Escritorio y la pantalla vieja no cambian.
5. Menú de abajo de 65 a 57 px, y la página deja justo ese lugar.
6. Resultado medido: la tarjeta pasa del 59 % al 50 % en el iPhone SE (54 % en el Android de 640 px de alto) y no cambia en los teléfonos grandes. El efecto del teclado abierto NO se pudo medir fuera de un teléfono real.
7. Sin migración.

## 1.3.18-beta.1 (2026-11-18)
Portal del cliente en el teléfono: el chat no queda a la mitad al escribir y el menú de abajo queda al fondo.
1. Chat: al tocar la caja de texto el teléfono abre el teclado y mueve la página, y el chat quedaba a la mitad de la pantalla. Ahora el marco del chat se pega arriba de la zona visible al enfocarse (dos veces, mientras sube el teclado y cuando ya subió) y, con el teclado abierto, ocupa justo el alto visible (`--alto-visible`, medido con `visualViewport`).
2. Menú de abajo (Inicio, Visitas, Mi cuenta): ya no queda «atravesado». Se apoya en el borde de la pantalla respetando la barra de inicio del iPhone (`safe-area-inset-bottom`) y se esconde mientras el teclado está abierto (en iPhone un menú fijo se quedaba flotando a media pantalla).
3. Solo el portal usa la pantalla completa (`viewport-fit=cover`) y, en Chrome de Android, el teclado achica la página en vez de taparla. La landing y las demás pantallas no cambian.
4. NO se probó en un teléfono real (no hay forma de abrir el teclado en el navegador de escritorio): hay que probarlo en iPhone y en Android. Si algo queda raro, lo más probable es el desfase al subir el teclado en iPhone (ver `MarcoChat`).
5. Sin migración.

## 1.3.17-beta.1 (2026-11-18)
Una entrevista que se queda sin hora ya no se pierde (cierra los dos huecos de 1.3.16).
1. «No se pudo» desde el correo: al abrirse la página de cambiar la hora, el sistema anota que la llamada NO ocurrió (si la hora de la llamada ya pasó), sin pedirle otro clic al cliente. Va por POST desde la página, que los escáneres de correo no ejecutan, y es idempotente. Así deja de llegarle el correo equivocado «¿Quieres contratarla?» a quien dijo que no se pudo.
2. Recordatorio escalonado para las entrevistas aceptadas que están sin hora (porque el cliente la soltó o nunca llegó a elegir): a las 24 h, correo al cliente con su enlace y aviso en la campana del portal; a las 48 h, tarea en la Bandeja («Cliente sin elegir hora», con el nombre) y aviso al compita en Telegram para que no espere sin saber (sin contactos ni enlaces). Cada peldaño sale una sola vez por cada vez que se quedó sin hora. La tarea se cierra sola cuando la solicitud vuelve a tener hora o se cierra.
3. Lo corre el cron `seguimiento` (paso 4, cada 5 minutos): no hay función programada nueva. Código en `lib/sin-hora.ts`.
4. Solo cubre entrevistas con horas libres (las de propuestas de horario son otro flujo). Sin migración.

## 1.3.16-beta.1 (2026-11-18)
«¿Cómo estuvo la llamada?»: el compita se queda en Telegram, y el cliente se entera y llega más rápido a reagendar.
1. Compita: «Sí, ocurrió» y «No se pudo» ahora son botones de Telegram que responden al toque (callback `ll:`), sin página web de por medio. Antes lo mandaban a una página que volvía a preguntar «¿la llamada no se pudo realizar?» y, al responder, mostraba «Ir a mi portal», que es el portal del CLIENTE. Solo la compita de esa solicitud puede responder.
2. Causa del «Ir a mi portal»: `pagina()` ponía ese botón por defecto en toda página de éxito, también las del compita. Ahora el botón depende de quién mira (`paginaPara`): el cliente vuelve a su portal; el compita vuelve a Telegram (o no ve botón). Aplica a todas las páginas de respuesta de solicitudes (responder, reagendar, seguimiento, resultado de la llamada, calificación).
3. Cliente: cuando el compita dice que la llamada no se pudo, además del correo llega un aviso en la campana del portal con el enlace directo a elegir otra hora. Y el botón «No se pudo» del correo «¿Pudiste hablar?» ya no pasa por la página intermedia de confirmación: va directo a la página de cambiar la hora (de 3 pasos a 2). El enlace «Sí, todo bien» conserva su confirmación.
4. Se probó que el correo al cliente SÍ sale cuando el compita dice que no se pudo (prueba 121); si en la prueba real no llegó, revisar spam y el registro de avisos (Más, Avisos). Si el cliente toca «No se pudo» y no termina de elegir hora, ya no queda anotado que la llamada no ocurrió, y más tarde puede recibir la pregunta de contratar.
5. Sin migración.

## 1.3.15-beta.1 (2026-11-17)
Un compita nuevo no cuenta en el sistema hasta tener el perfil lleno y Telegram activo.
1. En Personas, un compita sin verificar al que le falta el perfil (descripción y al menos un servicio) o Telegram sale como «Pendiente», con lo que le falta en la columna Estado («Falta perfil», «Falta Telegram» o «Falta perfil y Telegram»). Ya no aparece en «Todos» ni en los conteos de esa lista: se ve en el filtro nuevo «Pendientes».
2. Cuando completa el perfil y activa Telegram pasa solo a «Nuevo» (a la espera de que el equipo lo verifique). Antes, un compita dado de alta desde el CMC (inactivo) aparecía como «En pausa» aunque nunca hubiera sido verificado; ahora «En pausa» es solo para los ya verificados que se pausaron o desactivaron. Un compita ya verificado NO cambia aunque le falte algo, para no esconder a quien ya atiende familias; los bloqueados tampoco.
3. Complementa 1.3.5 y 1.3.6 (Telegram y verificar ya exigen el perfil): ahora además se ve con claridad quién está en el sistema y quién está pendiente. Sin párrafos nuevos: solo la etiqueta corta y el filtro.
4. Sin migración.

## 1.3.14-beta.1 (2026-11-17)
Un cliente invitado no cuenta como cliente hasta activar su cuenta.
1. Antes, al invitar a un cliente se le creaba la cuenta y ya figuraba como cliente (en Clientes y en Seguimiento) aunque nunca abriera el correo. Ahora queda como «Invitado» (`usuarios.activado = false`): no sale en Clientes ni en Seguimiento. Pasa a ser cliente cuando abre el correo y activa su cuenta.
2. En Más, Invitar aparece «Invitados sin activar» con un botón «Reenviar». Reenviar manda un enlace nuevo (el anterior deja de servir). Invitar otra vez al mismo correo hace lo mismo en lugar de rechazarlo; quien ya activó su cuenta sigue sin poder reinvitarse (409).
3. Los clientes que ya existían no cambian: solo se oculta a quien está marcado como no activado.
4. Sin migración.

## 1.4.0-beta.1 (2026-11-17)
CMC · Centro de Mando Compitaz (Sistema de Confianza) en el panel.
1. Nueva sección del panel, «Sistema de Confianza» (`/panel?sec=confianza`), con el permiso de monitorear. En el teléfono no cabe en la barra inferior: se entra desde Más.
2. **Operación real (solo lectura):** postulaciones de Compitas, Compitas habilitadas por el CMC y su estado en la web, y lo que requiere atención. Separa perfiles de prueba (lista en `lib/confianza/operativo.ts`), repetidas y demos. Cada Compita abre la ficha que ya existe en Personas. Las etapas intermedias, entrevistas, verificaciones y onboarding siguen en el Centro Compitas V2: la web todavía no tiene canal de lectura del CMC (ver `docs/confianza.md`).
3. **Demostración (`&cf_modo=demo`):** escenario sintético con 9 aspirantes ficticios. Se puede preseleccionar, entrevistar con los 8 criterios reales del CMC, verificar, hacer el onboarding, habilitar con los 7 controles, pasar a la operación y simular una solicitud con su aviso por Telegram (representado). Todo se guarda solo en el navegador; no llama a ninguna API ni a la base, no envía correos, mensajes ni pagos. Distingue lo comprobado, lo simulado y lo pendiente de validar.
4. Las reglas de selección del CMC quedan escritas como espejo en `lib/confianza/reglas.ts` (la fuente autorizada sigue siendo el CMC). La prueba 118 vigila las reglas, el motor de la demo y su aislamiento.
5. En la demostración el marco del panel esconde el correo, el «ver como» y los puntos rojos (muestran datos reales). Sin migración.
6. Login en los deploy previews: `lib/site.ts` usa la dirección del preview SOLO si la compilación es de Netlify «deploy-preview» (variable `CONTEXT`, fijada por `next.config.ts`) y la petición llega a `deploy-preview-N--compaz-beta.netlify.app`. Antes el proxy mandaba al login de micompaz.com y la sesión no volvía al preview. Producción no cambia. El administrador vuelve a la pantalla del panel de la que venía (`panelDeRegreso`). Prueba 119.
7. Rediseño para la presentación (sin tocar reglas ni datos): paleta clara propia del módulo (tokens `cf*` en `lib/design.ts`, usados SOLO en `components/panel/confianza/`), marca «Compaz · Centro de Operaciones» con el símbolo real (`public/confianza/simbolo-compaz.png`, recortado de `logo-nav.webp`), marca fija «Modo demostración · Datos ficticios» y explicación técnica plegada. Flujo visual de 6 pasos que también filtra la lista; filas con etapa, próxima acción y estado de atención; ficha con línea de progreso, navegación interna y lo guardado antes que el formulario (que queda plegado).
8. Errores corregidos: la próxima acción de un Compita activo decía «pasa al panel operativo» (ahora «Disponible para recibir solicitudes» y, aparte, lo que falta en su solicitud); la evidencia podía quedar «DEMOSTRACIÓN: DEMOSTRACIÓN: …» (el prefijo ahora es fijo y se normaliza); el mensaje de Telegram seguía mostrando Aceptar / No puedo después de aceptar; los formularios ahora dicen qué falta junto a cada campo y conservan lo escrito; «Operación real» explica por qué un perfil de prueba sale en la lista pero no cuenta.
9. El módulo pasa a llamarse **CMC** (menú: «CMC»; encabezado: «CMC» con el subtítulo «Centro de Mando Compitaz · Sistema de Confianza»). Cambio solo visual: `sec=confianza`, rutas y nombres internos siguen igual. Fondo blanco (el área principal del panel es blanca SOLO cuando la sección activa es el CMC), paleta `cf*` revisada (morado #32166B como acento) y la misma tipografía del panel. Las seis tarjetas del flujo se reemplazan por un stepper horizontal (línea continua, nodos numerados, contador y «Ver todos»), con desplazamiento interno en el teléfono. Indicadores en una franja ligera, filas con menos bordes, pestañas horizontales con subrayado morado y mensajes discretos. Se quita el símbolo anterior del encabezado; el logo propio del CMC (archivo original de Luis, `public/confianza/logo-cmc.png`, 74×74, sin redibujar: solo se recortó el margen de la captura y el fondo de fuera de las esquinas quedó transparente) va junto al título, a 28 px, solo dentro del CMC.
10. Diseño según la referencia visual aprobada (17-nov): subtítulo corregido a «Centro de Mando Compitaz · Sistema de Confianza»; paleta sobria (`cf*`: morado #473463, selección #5B4779, superficies #F6F6F8 / #F9F9FB / #F2F2F5, bordes #E5E5EB, texto #20202C / #646475); encabezado en una fila (logo de 40 px + CMC, etiqueta de demostración, selector compacto); los cuatro indicadores en UNA banda gris con iconos de línea; flujo sobre superficie gris con el tramo recorrido en morado y explicación de la etapa; tabla tipo SaaS con iniciales, encabezado gris y estados suaves; la ficha usa el mismo lenguaje. En el CMC el área principal es más ancha (`max-w-6xl`); las demás secciones conservan `max-w-5xl`.

## 1.3.13-beta.1 (2026-11-17)
Limpieza de Airtable, fase 3: la pantalla Postulaciones y el manual ya no hablan de Airtable.
1. En Más, Postulaciones y origen, la bandeja se llama «Por resolver» (postulaciones anteriores que el CMC no llegó a ver) y se resuelven con «La registré directamente en el CMC» o «No procede». Desaparecen los mensajes «La copia a Airtable está desactivada», «Todo lo recibido llegó a Airtable» y el detalle del error de Airtable.
2. El manual del equipo (¿Cómo veo de dónde llegan las postulaciones…?) y la ayuda ⓘ se reescriben sin Airtable. `pendientesDeAirtable` pasa a llamarse `pendientesPorResolver`.
3. Se actualizan los comentarios de `lib/captacion.ts`. SE QUEDAN, a propósito, el formato Airtable de `/api/cmc/postulaciones` (lo espera el Apps Script del CMC), las columnas `airtable_*` de la base y las etiquetas «Respaldo de Airtable» / «Importada de Airtable» de datos históricos.
4. Con esto termina la limpieza de Airtable en el código. Queda por hacer fuera del código: quitar de Netlify `AIRTABLE_*` y `POSTULACIONES_DESTINO`, y revocar la clave de Airtable. Sin migración.

## 1.3.12-beta.1 (2026-11-17)
Limpieza de Airtable, fase 2: el código de la web ya no usa Airtable.
1. Las postulaciones (`/api/waitlist`) se guardan SOLO en Supabase. Si Supabase falla, la persona ve un error 503 y puede reintentar, y el equipo recibe un aviso (como mucho uno cada 15 minutos). Ya no existe el respaldo directo a Airtable.
2. Se borran: el cliente de Airtable (`lib/airtable.ts`), las rutas de cron `reintentar-airtable` y `conciliar-airtable`, sus funciones programadas de Netlify, las pruebas de integración contra Airtable real y los trabajos `airtable` y `e2e` del flujo de GitHub. En `lib/captacion.ts` se quitan la copia, los reintentos, la conciliación y los avisos de la bandeja.
3. En la bandeja de postulaciones por resolver desaparece la resolución «Ya está en Airtable» (queda «La registré directamente en el CMC» y «No procede», las dos con nota obligatoria).
4. SE QUEDA a propósito el contrato con el CMC: `/api/cmc/postulaciones` sigue respondiendo en formato Airtable (columna «ID Airtable» de la hoja) porque cambiarlo exige que Luis cambie el Apps Script, y las columnas `airtable_*` de la tabla `postulaciones` (solo agregamos, nunca borramos).
5. La prueba 116 vigila que no vuelva a aparecer ninguna llamada a Airtable. La prueba 18 se reescribió para Supabase solo.
6. Pendiente: fase 3 (la pantalla Postulaciones todavía dice «Sin llegar a Airtable» y el manual lo menciona) y quitar en Netlify las variables `AIRTABLE_*` y `POSTULACIONES_DESTINO` (lo hace Juan). Sin migración.

## 1.3.11-beta.1 (2026-11-17)
La política de privacidad dice dónde se guardan los datos de verdad.
1. `/privacidad` decía «Tus datos se almacenan en Airtable». Ya no es cierto: las postulaciones y todo lo demás se guardan en Supabase. Ahora dice Supabase.
2. Es un texto legal público: conviene que Juan lo revise. El resto de la política no se tocó.
3. Es la fase 1 de la limpieza de Airtable. Sin migración.

## 1.3.10-beta.1 (2026-11-17)
Tope en el servidor y alarma de tráfico anormal para el punto rojo del panel (derivado de INC-002, ver `docs/incidentes.md`).
1. Las rutas `/api/admin/pendientes-bandeja` y `/api/admin/pendientes-pagos` cuentan las consultas de cada persona por minuto. Pasadas 30 por minuto (lo normal son unas 3) responden 429 con la explicación y la razón (`panel_consultas` en `lib/esperas.ts`, ya listado en Más, Límites y esperas). El navegador, al recibir 429, se calla un minuto.
2. Alarma: la primera vez que alguien pasa el tope llega un aviso urgente al equipo («Tráfico anormal: correo hizo N consultas en un minuto a la ruta»), una vez por hora y por persona y ruta, no una por consulta.
3. Falla abierto a propósito: si el conteo no se puede hacer, la consulta pasa. Es un freno contra errores, no una barrera de seguridad.
4. Alcance honesto: esto protege la base de datos y avisa, pero la función de Netlify igual se ejecuta en cada petición. El tope real de gasto en ejecuciones es una regla de Netlify (alerta de uso y reglas de límite de la plataforma), que se configura en Netlify, no en el código.
5. Sin migración.

## 1.3.9-beta.1 (2026-11-17)
URGENTE: el punto rojo del panel tumbaba la web con una lluvia de consultas.
1. Qué pasó: el 17-nov, entre la 01:00 y las 02:00 UTC, dos navegadores con el panel abierto hicieron cerca de 35.000 consultas a `/api/admin/pendientes-bandeja` (unas 5 por segundo cada uno; lo normal son unas 60 peticiones por HORA en todo el sitio). Eso gastó una cantidad enorme de ejecuciones de funciones de Netlify y las dos conexiones dejaron de poder abrir el sitio.
2. Causa: en `InsigniaPendiente` la función de suscripción era una flecha nueva en cada dibujo. React se desuscribía y volvía a suscribirse en cada dibujo; al quedar sin suscriptores el almacén borraba el número, y al volver a suscribirse consultaba al servidor y recuperaba el número, lo que forzaba otro dibujo. Un bucle sin fin mientras el panel estuviera abierto. Entró con el punto rojo (1.1.x).
3. Arreglo en tres capas: (a) la función de suscripción es estable (`useCallback`); (b) el almacén nunca hace más de una consulta cada 5 segundos por pestaña, junta las peticiones repetidas en una y no lanza otra si ya hay una en camino; (c) la prueba 113 reproduce el bucle (50 suscripciones seguidas = 1 consulta) y vigila que la suscripción siga estable.
4. Sin migración.

## 1.3.8-beta.1 (2026-11-16)
Estado del sistema ya no muestra nada de Airtable.
1. Se quitan de Más, Estado del sistema: la fila «Postulaciones sin enviar a Airtable» y los dos procesos «Reintento de envíos a Airtable» y «Conciliación con Airtable» (que además ya no se vigilan: no avisan si dejan de correr).
2. NO se toca el resto: las rutas, funciones programadas y el código de captación que todavía mencionan Airtable siguen igual, y la pantalla Postulaciones conserva su bandeja de «Sin llegar a Airtable». Con `POSTULACIONES_DESTINO=solo_supabase` no hacen nada; borrarlos es una limpieza aparte, en orden seguro.
3. Sin migración.

## 1.3.7-beta.1 (2026-11-16)
Más, Invitar y Postulaciones: el título ya no sale repetido.
1. El panel ya pone el título de cada herramienta de Más; Invitar y Postulaciones y origen ponían además el suyo, así que se leía «Invitar» dos veces. Ahora solo queda el del panel, con la descripción y su ⓘ debajo.
2. Sin migración.

## 1.3.6-beta.1 (2026-11-16)
El equipo no puede verificar ni activar a un compita sin el perfil público lleno.
1. Complementa 1.3.5 (que cierra Telegram): ahora «Verificar» y «Activar» responden con un error claro (409) si al compita le falta la descripción o al menos un servicio, y no cambian nada. El mensaje dice qué hacer: que lo complete (enlace del correo o /perfil en Telegram) o completarlo con Editar perfil.
2. Quitar la verificación o desactivar sigue funcionando siempre. La foto y el video siguen siendo opcionales.
3. Los textos y la ayuda ⓘ del botón Verificar lo avisan.
4. Sin migración.

## 1.3.5-beta.1 (2026-11-16)
Telegram no se activa sin el perfil público lleno.
1. Hallazgo: los compitas que entran por el CMC se crean con descripción vacía y sin servicios (el formulario de registro, que sí los exige, no lo pasan), y el bot los vinculaba igual diciéndoles «tu registro ya terminó». Mauricio Acacio y María Alejandra Navarro lo hicieron así.
2. Ahora, al escribir su nombre en el bot, si falta la descripción o los servicios NO se les da el código: se les envía por correo (nunca por Telegram, porque cualquiera puede escribir un nombre en el bot) el enlace para llenar el perfil, que vale 24 horas, y el bot les dice por qué. Al guardarlo, vuelven, tocan /start y escriben su nombre otra vez; ahí sigue el flujo normal.
3. Mínimo exigido: descripción y al menos un servicio, igual que el formulario de registro. La foto y el video siguen siendo opcionales. Sin correo registrado se les pide escribir a hola@micompaz.com.
4. El plazo de un minuto entre intentos aplica también aquí. Los compitas que ya estaban vinculados no cambian.
5. Sin migración.

## 1.3.4-beta.1 (2026-11-16)
«Ver el reporte» ya no se queda: al ver el reporte, el portal pasa a agendar la siguiente visita.
1. Causa real: tras terminar una visita, el portal decía «La visita terminó, ¿cómo te fue?» durante 12 horas SIN IMPORTAR si el cliente ya había abierto el reporte. Por eso el botón seguía ahí aunque ya lo estuviera viendo.
2. Ahora, cuando el cliente abre su pestaña de Visitas y el reporte de esa visita ya está listo, queda anotado (`visitas.reporte_visto_en`) y el estado pasa de «¿cómo te fue?» a «Agenda tu próxima visita» (o «Tu plan se agotó» si no le quedan visitas). Si el reporte todavía no llegó, no se anota y el aviso sigue hasta que llegue. La vista previa del equipo no lo marca.
3. Lo que hizo 1.3.3 sigue: la tarjeta oculta los botones que llevan a la misma pestaña.
4. MIGRACIÓN `20261117b_reporte_visto.sql`: agrega `visitas.reporte_visto_en`. Solo agrega. APLICARLA ANTES de publicar: el código ya la consulta.

## 1.3.3-beta.1 (2026-11-16)
Un botón de la tarjeta que lleva a donde ya estás ya no se muestra.
1. Al terminar la visita, «Ver el reporte» llevaba a la pestaña Visitas, pero la tarjeta (que ahora sale en todas las pestañas) seguía mostrando el mismo botón encima del reporte: tocarlo recargaba la misma página, en círculo.
2. Ahora, en cada pestaña, la tarjeta oculta los botones que llevan a esa misma pestaña. En Inicio sigue «Ver el reporte» y en Visitas queda el reporte sin botón repetido. Vale para todos los estados («Ver mis visitas», «Elegir la fecha», «Cambiar la fecha», «Completar la ficha»...).
3. Sin migración.

## 1.3.2-beta.1 (2026-11-16)
El chat del portal del cliente se distingue del resto de la pestaña Visitas.
1. Antes el chat quedaba sin marco, fundido con el fondo y las demás tarjetas. Ahora tiene su propio marco (borde morado, fondo tenue y sombra suave) y una altura fija con los mensajes desplazándose adentro, así que nunca estira la página.
2. Sin migración.

## 1.3.1-beta.1 (2026-11-16)
Portal del cliente: la campana de avisos.
1. Una campana arriba, junto al saludo, con un círculo rojo y el número de avisos nuevos (compita confirmó, llegó, la visita terminó...). Al abrirla se quita el círculo y la lista queda a la vista con los últimos 10 avisos; cada uno lleva a donde se atiende.
2. Los círculos se separan: la campana cuenta los avisos y la pestaña Visitas cuenta los mensajes sin leer. Entrar a Visitas deja ambos atendidos.
3. El equipo en vista previa no ve la campana ni marca nada.
4. Sin migración.

## 1.3.0-beta.1 (2026-11-16)
Portal del cliente: círculo rojo de mensajes sin leer.
1. La pestaña Visitas muestra un círculo rojo con el número de mensajes nuevos del compita o del equipo, sumado a los avisos nuevos. Se quita al entrar a Visitas (el chat queda a la vista). Lo que escribe el propio cliente no cuenta.
2. Si llega un mensaje mientras el cliente tiene otra pestaña abierta, el círculo aparece al instante (Realtime). Si lo tiene el chat a la vista, queda leído solo.
3. MIGRACIÓN `20261117_chat_leido.sql`: agrega `usuarios.chat_leido_en`. Solo agrega. Hasta que se aplique, el círculo de mensajes queda en cero (no rompe nada).

## 1.2.9-beta.1 (2026-11-16)
La ficha del cliente tiene el botón «Ver perfil del cliente», igual que la del compita tiene «Ver perfil público».
1. Abre el portal del cliente tal como él lo ve (vista previa del equipo, sin ejecutar acciones). Queda anotado en Actividad. Solo para administradores: un colaborador no lo ve.
2. Sin migración.

## 1.2.8-beta.1 (2026-11-16)
Portal del cliente, fase 3: Mi cuenta.
1. Mi familiar y Mi plan pasan a una sola pestaña, Mi cuenta, con las dos partes plegables. Queda abierta la que se pidió; si no, la ficha cuando falta y si no el plan.
2. Los enlaces viejos (?sec=familiar y ?sec=plan) siguen funcionando: llevan a Mi cuenta con esa parte abierta.
3. «Pronto en Compaz» queda plegado en Inicio.
4. El menú pasa de 4 a 3 pestañas: Inicio, Visitas, Mi cuenta.
5. Sin migración.

## 1.2.7-beta.1 (2026-11-16)
Portal del cliente, fase 2: recorrido de la visita y chat siempre abierto.
1. En la pestaña Visitas, arriba, un recorrido de 5 pasos: dirección, día y hora, confirmación del compita, la visita, reporte y calificación. Lo hecho queda en una línea con ✓ verde, el paso de ahora se destaca y lo que falta queda tenue.
2. El chat con el compita ya no se pliega cuando la visita está programada: siempre está abierto.
3. Sin migración.

## 1.2.6-beta.1 (2026-11-16)
Portal del cliente, fase 1: siguiente paso en todas las pestañas y círculo rojo en Visitas.
1. La tarjeta «qué pasa y qué sigue» ya no solo está en Inicio: aparece arriba en Visitas, Mi familiar y Mi plan.
2. La tarjeta dice en una frase qué viene después de ese paso («Después: tu compita confirma la hora»).
3. Un círculo rojo con número en la pestaña Visitas cuenta lo nuevo que aún no abriste. Se quita al entrar a Visitas. Que el portal estuviera abierto no lo quita. El equipo en vista previa no lo marca.
4. Sin migración (usa la columna `actuada_en` que ya existía).

## 1.2.5-beta.1 (2026-11-16)
El bloqueo «este compita no vuelve con este cliente» se ve y se levanta desde la ficha (hallazgo 17 de la auditoría de flujos).
1. Causa de «Este compita no está disponible» al contratar por segunda vez: el compita había reportado al cliente pidiendo no volver con él (en Telegram), eso creó un bloqueo, y la llamada del equipo se cerró como «Resuelto», que NO lo levanta. El bloqueo quedó activo y escondido: el cliente solo ve «no está disponible» (a propósito, sin el motivo), y el panel no tenía ninguna pantalla para verlo ni levantarlo (existía la ruta, pero ningún botón).
2. Ahora, en la ficha del compita y en la del cliente, aparece «No vuelven a trabajar juntos» con el nombre del otro, desde cuándo y el botón «Levantar el bloqueo» (con confirmación y ⓘ). Solo lo ve quien puede atender.
3. La llamada del equipo ya no se puede cerrar como «Resuelto» ni «Hablar con el cliente» si hay un bloqueo activo: la ventana lo avisa y solo ofrece «Mantener el bloqueo» o «Levantar el bloqueo», y el servidor lo exige (409). Así el bloqueo nunca queda escondido.
4. Sin migración.

## 1.2.4-beta.1 (2026-11-16)
«Insistir al compita» en una cita sin confirmar de verdad funciona (hallazgo 16 de la auditoría de flujos).
1. Bug: el botón no reenviaba la cita. La cita se le manda al compita por Telegram sin guardar un aviso, así que el botón buscaba «el último aviso sin atender de ese compita», que casi nunca era el de la cita. Si ese aviso ya no aplicaba (por ejemplo una solicitud ya respondida), no salía nada y aun así se contaba como «reenviado 1 de 3».
2. Ahora, en una tarea de cita sin confirmar, insistir le manda al compita LA CITA pendiente con sus botones «Confirmo la cita» y «No puedo a esa hora» (`recordarCitaAlCompita`). El tope sigue siendo uno cada 30 minutos y 3 por propuesta, contado con eventos `cita_insistida`.
3. Si la cita ya se resolvió (la visita se programó, terminó o la propuesta cambió), no se manda nada y la tarea se cierra, y la Bandeja ya no ofrece el botón. Sin Telegram vinculado o si Telegram falla, lo dice claro y no cuenta como reenvío.
4. Arreglo general: en cualquier «Insistir», un aviso que ya no aplica o que ya se envió deja de contarse como reenviado; se explica («No se reenvió nada: eso ya se resolvió») y, si ya no aplica, se cierra la tarea. La pantalla vuelve a leer la lista después de cada intento.
5. Sin migración.

## 1.2.3-beta.1 (2026-11-16)
Las tareas de la Bandeja se cierran solas cuando lo que las originó ya se resolvió, y se leen mejor (hallazgo 15 de la auditoría de flujos).
1. «Cita sin confirmar» seguía abierta aunque la cita ya se hubiera confirmado, hecho y cerrado. Ahora se cierra en el momento (el compita confirma o rechaza la hora, el cliente elige otra o reagenda) y, además, la escalera barre cada 5 minutos las que hayan quedado abiertas por cualquier otro camino (`lib/tareas-obsoletas.ts`): sin propuesta vigente, visita terminada o inexistente, o una propuesta ya reemplazada. Lo mismo para «cita sin Telegram» cuando el compita ya tiene Telegram. Cierra también las que ya estaban atascadas.
2. La nota de una tarea larga se podía cortar sin forma de leerla: ahora lleva «Ver más» y «Ver menos».
3. El botón apagado («Insistir al compita» dentro de su espera de 30 minutos o con 3 envíos ya hechos) ahora dice en una línea visible por qué y cuándo vuelve; la razón completa sigue en el ⓘ.
4. Los emojis de las tareas (📅, ⏳, ⚠️) se quitan en el panel, también de las ya guardadas (regla: emojis solo en Telegram). El texto «hace 0 horas» pasa a «hace menos de una hora».
5. Sin migración. Las tareas de seguridad y emergencia se siguen cerrando a mano a propósito.

## 1.2.2-beta.1 (2026-11-16)
Los correos del fin de la visita salen por el sistema de avisos (Nivel 1, parte C).
1. El resumen de la visita (al terminar) y el reporte de bienestar (cuando el compita termina el cuestionario) dejan de enviarse directo desde Telegram: ahora son los avisos `visita_resumen` y `visita_reporte`, que arman el correo al enviar con lo que hay en la base. Así el portal del cliente recibe la novedad en vivo («La visita terminó. Ya puedes calificarla.» y «El reporte de bienestar de la visita está listo.») y el correo es el respaldo: con `CORREO_RESPALDO=diferido` se cancela si el cliente ya lo vio y los dos se juntan en uno solo si llegan seguidos. Apagado, salen al instante como antes.
2. El resumen con IA del reporte se escribe y se guarda en `reportes_visita.resumen_ia` antes de avisar (antes se guardaba después de enviar el correo), así el portal y el correo muestran el mismo texto.
3. Lo que lee el compita en Telegram cambia: «Ya le dejamos el resumen básico a la familia en su portal» y «la familia ya puede ver el reporte en su portal».
4. `lib/resend.ts`: `armarVisitaResumen` y `armarResumenConReporte` arman el contenido sin enviar; `sendVisitaResumen` y `sendResumenConReporte` siguen existiendo para el envío directo. Sin migración nueva.

## 1.2.1-beta.1 (2026-11-16)
El correo al cliente como respaldo del portal (Nivel 1, parte B). Se enciende con `CORREO_RESPALDO=diferido` en Netlify; apagado, todo sale como antes.
1. Cada aviso por correo al cliente ya genera su novedad (el portal se actualiza en vivo). Con el interruptor encendido, el correo espera según la urgencia y si el portal está abierto: lo crítico sale ya; lo demás, 15 minutos con el portal abierto y 3 con el portal cerrado.
2. Si el cliente ve la novedad en el portal, el correo se cancela («ya lo vio en el portal»). Si varios correos del mismo cliente están listos (o por salir en los próximos 5 minutos), salen juntos en UN correo con la lista y un botón al portal («agrupado en un solo correo»).
3. Lo corre el cron de la escalera (cada 5 minutos), antes de los demás pasos (`procesarCorreosDiferidos`, `lib/correos-diferidos.ts`). Solo toca los avisos que nacieron con su novedad; los demás pendientes siguen igual. Un respaldo o reenvío (`respaldoDe`) sale al instante.
4. Manual del equipo: «Un cliente dice que su correo no llegó al instante». Reglas completas en `docs/ciclo-comunicaciones.md`. Sin migración nueva (usa la de 1.2.0).
5. Todavía NO pasan por esta regla los correos que no salen por `notificar()`, como los del fin de la visita (parte C) y algunos del flujo de pago y de Telegram.

## 1.2.0-beta.1 (2026-11-16)
Novedades del cliente y portal en vivo (Nivel 1, parte A: la base). El portal es el centro de mando; el correo pasa a ser respaldo (parte B).
1. Migración `20261116_novedades_cliente.sql` (solo agrega, **la aplica Juan en compaz-prod antes de desplegar**): tabla `novedades_cliente` (lo que le pasa al cliente, con `vista_en` y `actuada_en`) con permiso de lectura solo de las propias y tiempo real, y la columna `usuarios.portal_visto_en`.
2. `lib/novedades.ts` y `lib/novedades-politica.ts`: registrar una novedad (una sola vez por clave), marcar lo visto, el latido del portal y las reglas de cuándo hace falta el correo según la urgencia (crítico, accionable, informativo) y si el portal está abierto (15 minutos con el portal abierto, 3 con el portal cerrado; lo crítico, ya).
3. En el portal (y el dashboard viejo), solo para clientes: `NovedadesEnVivo` escucha las novedades del cliente en tiempo real (la pantalla se actualiza al instante), manda un latido cada 45 segundos con la pestaña a la vista y marca lo nuevo como visto cuando el cliente lo está mirando. Rutas nuevas `POST /api/portal/latido` y `POST /api/portal/novedades/vistas`. Si el tiempo real falla, el portal sigue actualizándose por consultas periódicas.
4. Todavía no se genera ninguna novedad ni cambia ningún correo: eso llega en la parte B.

## 1.1.18-beta.1 (2026-11-16)
Los correos le dicen al cliente que no hace falta hacer clic si ya tiene el portal abierto (hallazgo 14 de la auditoría de flujos).
1. Todo correo al cliente que trae un botón al portal ahora lleva debajo: «Si ya tienes tu portal abierto, no hace falta que hagas clic: se actualiza solo y lo verás ahí.» Así, cuando el cliente ya está viendo su portal y le llega «tu compita confirmó», sabe que no tiene que abrir otra pestaña.
2. Se agrega en un solo lugar, `sendEmail` (el único punto por el que sale todo correo), con `lib/correo-portal.ts`: busca el primer enlace al portal (/dashboard o /portal), pone la nota justo debajo, una sola vez, y deja igual los correos sin botón al portal (sala de videollamada, panel del equipo, enlaces externos). Los correos nuevos la reciben solos.
3. Complementa a «una sola pestaña del portal» (1.1.17). Sin migración.

## 1.1.17-beta.1 (2026-11-16)
Una sola pestaña del portal (hallazgo 13 de la auditoría de flujos).
1. Al abrir el portal desde el botón de un correo teniéndolo ya abierto, se creaba una segunda pestaña idéntica. Un navegador no permite que un enlace (ni una página) pase al frente otra pestaña, así que ahora: la pestaña que ya estaba abierta se actualiza sola (ve lo nuevo sin hacer nada) y la pestaña nueva se queda quieta con un aviso («Ya tienes Compaz abierto en otra pestaña»), intenta cerrarse sola (el navegador solo lo permite a veces) y ofrece «Usar esta pestaña» o «Cerrar esta pestaña».
2. Si el cliente elige usar la nueva, la vieja queda en pausa con el mismo aviso. Si dos pestañas se abren a la vez, solo una queda vigente.
3. Solo para clientes (no para el administrador ni la vista previa), en el portal y en el dashboard viejo. Se comunica entre pestañas del mismo navegador (BroadcastChannel); no manda nada al servidor. Sin migración.

## 1.1.16-beta.1 (2026-11-16)
Teléfonos con país y validación (hallazgo 12 de la auditoría de flujos).
1. Nuevo módulo `lib/telefono.ts` (compartido por el servidor y la pantalla): cada país define cuántos dígitos lleva su número y cómo empieza (Venezuela, EE. UU. y Caribe +1, Colombia, España, México, Panamá, Chile, Argentina, Perú, Ecuador, Brasil, Costa Rica, Portugal, Italia y Reino Unido; cualquier otro con su + y entre 8 y 15 dígitos). Quita el 0 de marcación local, acepta espacios, guiones y paréntesis, y rechaza lo que no existe (operadora inventada, dígitos de más o de menos, letras). Todo se guarda en formato internacional sin espacios (+584145550101).
2. El teléfono del contacto en el sitio (dirección de la visita) ahora tiene país y número por separado (Venezuela por defecto, en dos filas a 375 px), dice en el momento si el número calza con las reglas del país y cómo se guardará («Se guardará como +58 414 555 0101»). El servidor valida igual: ya no basta cualquier cadena de 7 dígitos.
3. Lo ya guardado no se toca; al editar la dirección se reconoce y se muestra bien. No se cambiaron todavía los otros teléfonos del sistema (ficha del cliente, registro del compita, solicitud de postulación): usan una validación más simple. Sin migración.

## 1.1.15-beta.1 (2026-11-16)
La dirección es requisito para agendar una visita (hallazgo 11 de la auditoría de flujos).
1. Antes se podía pedir y confirmar una cita sin haber puesto la dirección (después se perseguía con recordatorios y tareas). Ahora el servidor no deja al cliente pedir la hora (`PUT /api/visita/fecha` responde 409) hasta que registre la dirección y el contacto en el sitio, y el compita no puede confirmarla sin ellos (`confirmarCita` responde `sin_direccion` y Telegram le explica por qué).
2. En el portal, «¿Dónde será esta visita?» va ANTES de la fecha y el botón de confirmar la fecha queda apagado, con un aviso, hasta que se guarde la dirección; se enciende solo al guardarla. Lo mismo en el dashboard viejo.
3. Sin migración.

## 1.1.14-beta.1 (2026-11-16)
Punto rojo con número en el menú del panel (hallazgo 10 de la auditoría de flujos).
1. Junto a Bandeja aparece un punto rojo con el número de tareas NUEVAS que aún no has visto, como los mensajes sin leer: se quita al abrir la Bandeja con la pestaña a la vista y vuelve a aparecer cuando llega algo nuevo. Lo «visto» se guarda en cada navegador, por persona. Junto a Pagos, el número de pagos por confirmar: ese NO se quita al verlo, se va al confirmarlos (es dinero esperando).
2. Está en el menú de escritorio y en la barra del teléfono, solo para quien tiene el permiso de esa sección, con un texto que dice qué cuenta (al pasar el cursor y para lectores de pantalla). La ayuda ⓘ de la Bandeja y el manual lo explican.
3. El número también sale en el título de la pestaña del navegador, por ejemplo «(3) Panel». Se consulta cada 20 segundos con la pestaña a la vista y cada 60 con la pestaña oculta; una sola consulta sirve a todos los puntos. Al resolver una tarea o confirmar un pago se actualiza al instante.
4. Rutas nuevas `GET /api/admin/pendientes-bandeja?desde=` (permiso atender: devuelve `n`, `nuevas` y `ahora`) y `GET /api/admin/pendientes-pagos` (permiso pagos). Solo devuelven números. Sin migración.

## 1.1.13-beta.1 (2026-11-16)
El chat que el equipo revisa se actualiza solo (hallazgo 9 de la auditoría de flujos).
1. El chat entre cliente y compita en el panel se cargaba una sola vez al abrirlo: había que cerrarlo y abrirlo de nuevo para ver mensajes nuevos. Ahora se actualiza cada 10 segundos, solo con la pestaña a la vista, y pide únicamente los mensajes nuevos.
2. Actualizar NO anota un acceso nuevo (serían cientos de líneas en Actividad), pero tampoco se salta el motivo: el servidor solo responde si esa misma persona abrió ese mismo chat en los últimos 30 minutos. Pasado el plazo se detiene y aparece «Seguir viendo», que lo abre de nuevo (un colaborador da su motivo otra vez) y lo anota otra vez.
3. `POST /api/admin/chat` acepta `refrescar: true` y `desde`. Sin migración.

## 1.1.12-beta.1 (2026-11-16)
La Bandeja se actualiza sola y los pagos tienen su pestaña (hallazgo 8 de la auditoría de flujos).
1. La Bandeja no tenía actualización automática (solo Actividad y Estado la tenían): hacía falta recargar a mano. Ahora se actualiza cada 30 segundos, o cada 15 si hay un pago por confirmar, y solo con la pestaña a la vista (`AutoRefresh`: no gasta recursos con la pestaña oculta).
2. Pestaña nueva «Pagos» (permiso de pagos): arriba «Por confirmar» (con el tiempo que lleva esperando cada uno y el botón Confirmar pago) y debajo los pagos registrados y anulados. También se actualiza sola. La tarea de pago sigue en la Bandeja.
3. `POST /api/admin/confirmar-pago` acepta `solicitud_pago_id` además de `flag_id`; el monto y el cliente siempre salen del servidor. Sin migración.

## 1.1.11-beta.1 (2026-11-15)
Ver el perfil público de cada compita, tal como lo ve la familia (hallazgo 7 de la auditoría de flujos).
1. En la ficha del compita, el botón «Ver perfil público» abre `/panel/perfil-publico/[id]`: el mismo perfil que ve la familia (foto, sobre mí, servicios, zonas, disponibilidad, video y reseñas publicadas), con lo que el compita llenó. Funciona aunque aún no esté verificado y dice qué le falta para aparecer en el listado.
2. La pieza del perfil se sacó del listado de la familia a `components/ui/PerfilPublicoCompita.tsx`: ahora el equipo y la familia ven exactamente lo mismo.
3. Solo con el permiso de cuentas, solo lectura, sin teléfono ni correo. Sin migración.

## 1.1.10-beta.1 (2026-11-15)
«Todo de este compita» y «Todo de este cliente» en la ficha de Personas (hallazgo 6 de la auditoría de flujos).
1. Para revisar la calidad sin salir de la ficha. Compita: foto, enlace a su video, cómo lo ve la familia (descripción, servicios, horarios), calificaciones y reseñas (con si están publicadas), solicitudes y visitas. Cliente: ficha del familiar, plan, solicitudes, visitas y reseñas que escribió.
2. Solo con el permiso de cuentas y solo lectura. Nunca lleva teléfono ni correo. La condición y las notas de salud del familiar las ve solo un administrador.
3. Sin migración.

## 1.1.9-beta.1 (2026-11-15)
Responder una duda del compita desde el panel (hallazgo 5 de la auditoría de flujos).
1. La tarea «Duda sin resolver» ahora tiene el botón «Responder por Telegram»: el equipo escribe la respuesta en el panel (hasta 800 caracteres, sin teléfonos ni correos) y el bot se la envía al compita como mensaje del equipo. Antes la tarea decía «respóndele por Telegram» y no había cómo hacerlo desde el sistema.
2. Al enviar, la tarea se cierra y queda un evento con quién respondió y qué dijo. Si Telegram falla o el compita no lo tiene vinculado, la tarea sigue abierta y se explica por qué.
3. Ruta nueva `POST /api/admin/responder-duda` (permiso «atender»). Sin migración.

## 1.1.8-beta.1 (2026-11-15)
El portal muestra la hora elegida para la entrevista (hallazgo 4 de la auditoría de flujos).
1. Tras elegir hora, la tarjeta dice «Esperando que X confirme tu hora», la hora que eligió (en su hora y en la de Caracas) y que está pendiente de confirmar por el compita.
2. Solo cambia texto y lectura: no requiere migración.

## 1.1.7-beta.1 (2026-11-15)
Seguridad del lugar en la solicitud del cliente (hallazgo 3 de la auditoría de flujos).
1. Con lugar privado, el formulario exige además: si hay animales; y, si estará alguien más, si habrá menores de edad y si estarán toda la visita o solo una parte. Opcional: «hay alguien con quien el compita no debe quedarse a solas». Todo por opciones, sin nombres ni texto libre.
2. El compita lo ve en el aviso de Telegram antes de aceptar; la precaución sale como advertencia y le recuerda que puede no aceptar.
3. Migración `20261115b_solicitud_datos_lugar.sql` (solo agrega la columna `solicitudes.datos_lugar`; la aplica Juan en compaz-prod antes de desplegar). Las solicitudes anteriores no muestran nada.

## 1.1.6-beta.1 (2026-11-15)
Casillas de servicios futuros del compita (hallazgo 2 de la auditoría de flujos).
1. Voluntariado y cuidado de mascotas: sin iconos y solo con de qué trata el servicio (se quitó la lista de preguntas futuras).
2. Las casillas «Quiero ofrecer este servicio» ya funcionan: guardan el interés en `compitas.intereses_futuros` desde el registro, la corrección y el perfil. La ficha del panel lo muestra.
3. Migración `20261115_compita_intereses_futuros.sql` (solo agrega una columna con valor por defecto; la aplica Juan en compaz-prod antes de desplegar).

## 1.1.5-beta.1 (2026-11-15)
Texto del onboarding del compita en masculino (hallazgo 1 de la auditoría de flujos).
1. `/onboarding`: «Bienvenida a Compaz» pasa a «Bienvenido a Compaz» y «recibir visitas» a «recibir solicitudes». El compita siempre va en masculino.
2. Solo cambia texto: no requiere migración.

## 1.1.4-beta.1 (2026-11-13)
Permisos del registro de sincronizaciones del CMC (corrección tras el traslado a Virginia).
1. Migración `20261113b_cmc_sincronizaciones_permisos`: `service_role` vuelve a tener solo lectura y alta sobre `cmc_sincronizaciones` (lo aprobado en la `20261111`). Al copiar la base a `compaz-prod` había quedado con todos los privilegios. Solo cambia privilegios: no toca datos, columnas, restricciones ni RLS. Es idempotente y no depende del historial de migraciones.
2. Comprobación de solo lectura `tests/sql/cmc_sincronizaciones_permisos.sql` y prueba local completa `tests/sql/cmc_permisos_local.sh` (estado de `compaz-prod`, corrección aplicada dos veces, datos intactos y operaciones de la web).
3. Sin cambios de código: no requiere despliegue por sí sola.

## 1.1.3-beta.1 (2026-11-12)
Personas sin viajes al servidor.
1. Personas recibe la lista completa una vez; ordenar, filtrar por vista o estado, buscar (letra por letra) y cambiar de página se resuelve en el navegador (`PersonasInteractivo`, `lib/panel-personas-cliente.ts`). La dirección se mantiene al día con `history.replaceState` (con un retraso corto): refrescar o compartir el enlace restaura el mismo estado. Abrir una ficha o un chat sigue yendo al servidor.
2. Medido en producción tras la 1.1.2: el contenido completo de cada pantalla llega en 250 a 450 ms casi siempre (antes 700 a 1750 ms); quedan picos ocasionales de 600 a 860 ms por arranque en frío de la función.
3. Se documenta el cambio de producción a Virginia y la vuelta atrás.

## 1.1.2-beta.1 (2026-11-12)
El panel se siente inmediato.
1. El menú y el encabezado del panel salen al instante; los datos de cada pantalla llegan después, con un esqueleto gris mientras tanto (`app/panel/loading.tsx` y `ContenidoPanel` dentro de `Suspense`).
2. Los enlaces del panel ya no precargan: cada precarga ejecutaba la pantalla entera en el servidor (decenas de peticiones en segundo plano que gastaban créditos de Netlify y competían con lo que hacía la persona).
3. El proxy de /panel y /admin ya no consulta a Supabase Auth en cada pantalla (solo renueva la sesión); la página sigue verificando al usuario.
4. Más, Estado, Velocidad: botón para el administrador que mide la latencia entre el servidor y la base.

## 1.1.1-beta.1 (2026-11-12)
Preparación de la migración de Supabase a Virginia.
1. La dirección de Supabase en la política de seguridad del navegador (CSP) ya no está escrita a mano: sale de `NEXT_PUBLIC_SUPABASE_URL`. Cambiar de proyecto (o volver atrás) es solo cambiar la variable.
2. Scripts de migración (`scripts/migracion/`) y plan (`docs/migracion-supabase-virginia.md`).

## 1.1.0-beta.1 (2026-11-12)
Integración del CMC de Luis con el panel nuevo, en un solo sistema.
1. La ficha del compita muestra su estado en el CMC: ID COM-, si el CMC lo permite, último cambio y lo que le falta para recibir solicitudes.
2. Si el CMC no permite a un compita, el panel no deja verificarlo ni activarlo (el servidor también lo rechaza); quitar la verificación o desactivar siempre se puede.
3. La alta manual y la invitación por enlace no duplican un perfil que ya existe desde el CMC.
4. Entra la rama `feat/cmc-compitas`: ruta `POST /api/cmc/compitas`, sincronización de compitas habilitadas, guardas de `cmc_permite` en solicitudes y asignaciones, y vigilancia de la foto horaria.
5. El panel viejo no vuelve: lo que Luis había puesto en el dashboard viejo ahora vive en la ficha del panel nuevo.

## 1.0.0-beta.1 (2026-11-12)
Primera versión completa del panel nuevo `/panel` (sustituye al `/admin` viejo).
1. Panel con datos reales: Bandeja, Personas, Seguimiento, Visitas y Más (reseñas, pagos, avisos, cobertura, equipo y permisos, ajustes, postulaciones y origen (CMC), invitar, actividad, registro de accesos, límites, manual, estado).
2. Ajustes conectados, llamadas en sala incrustada con aviso de fin, esperas explicadas y permisos por colaborador.
3. Dos rondas de auditoría resueltas, rendimiento del Seguimiento, validación de correos y eliminar cuenta conservando el historial.
4. Líneas de servicio futuras como "Próximamente" y sección "Cuidador de mascotas" en el perfil del compita.
5. Emojis solo en Telegram y en las estrellas de calificación.
6. Incluye la integración de CMC desde Supabase de Luis.

Pendiente para salir de beta: probar Telegram, llamadas y avisos en vivo; Stripe; texto legal; claves de Turnstile; base de pruebas separada y respaldos.
