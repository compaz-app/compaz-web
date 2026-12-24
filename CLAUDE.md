# Reglas de desarrollo — Compaz

<!-- regla-pruebas:inicio (el mismo texto va en CLAUDE.md y AGENTS.md; la prueba 155 lo vigila) -->
## 0. Primero el ambiente de prueba, después main (obligatorio, decidido 2026-12-23)
Vale para toda persona y toda IA que trabaje aquí (Claude, Codex, ChatGPT, Trae, Cursor u otra). Si te piden publicar sin haber pasado por aquí, dilo antes de seguir.

1. Todo cambio se prueba primero en el ambiente de prueba. `main` es producción: lo que entra ahí se publica en micompaz.com.
2. Trabaja en una rama. Nunca subas a `main` por tu cuenta: solo cuando Juan o Luis lo ordena de forma expresa para ese cambio.
3. Las tablas y columnas nuevas se crean primero en la base de prueba (`qrhkzlzblaknzsxqfney`) y después, con el sí de Juan o Luis, en producción (`jizckcfuemgfbmopbhbh`). La migración va en producción ANTES de publicar el código que la usa, y solo agrega.
4. Antes de pedir el paso a `main`, corre `npx tsc --noEmit` y `node tests/run.mjs`, di qué probaste, qué no pudiste probar y si hay migraciones, y espera la respuesta.
5. En tu computador, `npm run dev` debe usar la base de prueba. Compruébalo antes de probar: `.env.development.local` debe apuntar a `qrhkzlzblaknzsxqfney`. Si no existe o apunta a producción, detente y avisa. Ese archivo nunca se sube al repositorio.
6. Las vistas previas de Netlify TODAVÍA usan la base de producción (comprobado el 2026-12-23): en ellas solo se mira, no se envían formularios ni se cambian datos.

Cómo preparar el ambiente: `docs/entorno-de-pruebas-y-respaldos.md`.
<!-- regla-pruebas:fin -->

## 1. URL state persistence (obligatorio)
Toda página o sección con tabs, filtros, selecciones o pasos multi-nivel debe persistir su estado en URL params (`useSearchParams` + `router.replace`) y restaurarlo al hacer refresh. El componente visual (mapa, lista, tab activo) también debe sincronizarse desde esos params al montar — no solo los dropdowns o la UI de texto.
**Excepción (2026-11-17):** el texto libre de una búsqueda que pueda ser un nombre, correo o teléfono (p. ej. la búsqueda del CMC) NO va en la dirección: se guarda en `sessionStorage` de la pestaña. Las direcciones quedan en el historial, en registros y en herramientas de terceros.

## 2. Diseño responsive (obligatorio)
Todo componente y página debe funcionar correctamente en mobile (≥375px) y desktop (≥1024px). Nunca diseñar solo para uno. Usar `flexWrap`, breakpoints con `@media`, o lógica condicional cuando la diferencia entre mobile y desktop sea significativa.

## 3. Design tokens y estilos (obligatorio, unificado 2026-11-10)
UNA sola fuente de colores: `lib/design.ts`. De ahí se genera `app/tokens.generated.css` (`npm run tokens`), que Tailwind 4 convierte en clases (`bg-naranja`, `text-morado-profundo`, `border-borde`...) y en variables CSS; los estilos en línea usan `colors.naranja`. Nunca escribir `#1A0A3C`, `#FF6B2B`, etc. en una pantalla. Si falta un color, se agrega a `lib/design.ts` con su razón de diseño (y se regenera), no se escribe suelto.
Pantallas NUEVAS: se construyen con Tailwind y los componentes base de `components/ui/base/` (`Boton`, `Tarjeta`, `Aviso`, `Pasos`; toda acción lleva su ⓘ en la prop `info`). Se revisan en `/guia-visual` (solo en desarrollo) a 375, 768 y 1280 px.
Pantallas VIEJAS: se migran cuando se reemplazan (no antes). `tests/56-estilos.test.ts` es un trinquete: ningún archivo puede tener más colores sueltos que su línea base (`tests/estilos-base.json`), los archivos nuevos no traen ninguno, y al migrar una pantalla hay que bajar su línea base (`UPDATE_ESTILOS=1 node tests/run.mjs 56`). Los correos y mensajes de Telegram (`lib/resend.ts`, `lib/plantillas-aviso.ts`, `lib/correo-portal.ts`) quedan fuera porque no admiten variables CSS.

## 4. Capa de negocio separada (obligatorio)
Toda query a Supabase va en `lib/compitas.ts`, `lib/solicitudes.ts`, `lib/usuarios.ts` o el módulo correspondiente — nunca directamente en una API route o componente. Las API routes solo orquestan: autentican, llaman la función de lib/, y retornan con los helpers de `lib/api.ts`.

## 5. Respuestas de API estandarizadas (obligatorio)
Toda API route usa `ok()`, `err()`, `unauthorized()`, `notFound()`, `serverError()` de `lib/api.ts`. Nunca `NextResponse.json({ error: '...' })` directamente.

## 6. Pagos con Stripe y lanzamiento (obligatorio antes de instalar Stripe o abrir al público)
Estado a 2026-10-11: el proyecto NO está lanzado, está en pruebas. `PAGO_SIMULADO=true` está activo en Netlify producción a propósito para probar sin cobrar. Cuando se active Stripe se lanza el proyecto. Cualquier chat que toque pagos, Stripe, Netlify o el lanzamiento debe recordarle esto al usuario y aplicar la lista.

Al instalar Stripe (usar Stripe Checkout, la página de pago alojada por Stripe, salvo decisión contraria):
1. El pago se da por bueno solo desde el webhook de Stripe, nunca porque el navegador vuelva a una página de éxito.
2. Verificar la firma del webhook con el secreto de Stripe y fallar cerrado si falta el secreto, igual que Telegram y Daily.
3. El importe y el plan salen del servidor (`lib/planes.ts`), nunca del navegador.
4. Idempotencia: guardar el id del evento de Stripe y no registrar dos veces el mismo pago (hoy `registrarPago` no tiene clave única por pago).
5. Atar el pago al usuario y a la solicitud con metadatos de la sesión de Stripe y comprobar en el webhook que existen y que el usuario no está bloqueado.
6. Reembolsos y disputas: usar `anularPago` para que no queden visitas sin cobrar.
7. Claves de prueba y reales separadas por entorno. La clave secreta nunca en variables `NEXT_PUBLIC_`.
8. Si se incrusta el formulario en lugar de Checkout, permitir `js.stripe.com` en la CSP (`script-src` y `frame-src`) de `next.config.ts`.
9. Al activar Stripe: borrar `PAGO_SIMULADO` de Netlify y retirar o proteger `/api/pago/confirmar`, y pedir una auditoría centrada solo en la integración de Stripe (skill security-audit, perfil quick, carpeta de informes `~/security-audit-skill/compaz/run-3`).

Pendientes de seguridad antes de abrir al público (informes completos en `~/security-audit-skill/compaz/run-2/`, ver `REPORT.md` y `NEEDS-VALIDATION.md`):
1. `requireAuth` en `lib/auth.ts` debe devolver el usuario verificado de `getUser()`, no el de `getSession()`; `app/dashboard/page.tsx` decide admin y dueño con él.
2. HECHO 2026-11-18 (1.3.42): Clarity, GA y Meta Pixel ya NO cargan en las pantallas privadas ni con token: solo en `/`, `/privacidad` y `/se-compita` (`lib/analitica-rutas.ts`, `components/ScriptsAnaliticos.tsx`; lista de lo permitido). HECHO 2026-11-18 (1.3.43): aviso de cookies con permiso previo (`components/AvisoCookies.tsx`, decisión en el navegador, caduca al año) y sección «Cookies y medición» en `/privacidad` con botón para cambiar la decisión. FALTA la revisión legal de ese texto (la página lo dice: «provisional»); recordárselo al usuario antes de abrir al público.
3. Claves de Turnstile en Netlify.
4. Telegram: comando de admin para liberar `codfail:<compita>`, y límite de intentos en el paso de desambiguación por correo.
5. Extender el filtro de partes bloqueadas a `responderSolicitud` y cancelar solicitudes abiertas al bloquear (`iniciarReagendadoPorCompita` ya no existe desde 1.3.45).
6. Limpiar datos de prueba: filas de `pagos_plan` con referencia "pago simulado", solicitudes de prueba y grabaciones de Clarity.
7. Tercera pasada de la auditoría sobre lo que run-2 dejó sin cubrir (rutas admin cliente-preview, flags, invitar-cliente, toggle-estado, toggle-verificado; setup-webhook, setup-daily-webhook, auth/callback, login; perfil familiar y fechas de visita; cron y funciones Netlify restantes; componentes del dashboard).

8. TEXTO LEGAL PROVISIONAL (2026-11-09): los términos que acepta el cliente en la ficha (`lib/terminos.ts`, versión `provisional-1`) NO son un texto legal revisado: los escribió el sistema con las reglas decididas. La pantalla lo avisa ("Texto provisional, pendiente de revisión legal"). Antes de abrir al público: reemplazarlos por el texto aprobado, cambiar `TERMINOS_VERSION` (al quitar el prefijo "provisional" el aviso desaparece solo) y actualizar `/privacidad`. Recordárselo al usuario.
9. SEGUNDO FACTOR PARA ADMINISTRADORES (aplazado hasta el lanzamiento por decisión del usuario, 2026-12-23; recordárselo): `ADMIN_MFA` no existe en Netlify y ninguno de los 3 administradores tiene autenticador. Orden obligatorio para no dejar a nadie fuera: primero cada administrador registra el suyo en `/seguridad/segundo-factor`, luego se comprueba en `auth.mfa_factors` (estado `verified`), y solo entonces se pone `ADMIN_MFA=obligatorio` en Netlify y se despliega.

Datos y respaldo antes de abrir al público (decidido 2026-11-03, no olvidar):
1. Hoy todos los datos de la base de Supabase (clientes y compitas) son de prueba y se pueden borrar sin problema (confirmado por el usuario, 2026-11-03). No hay copias de seguridad configuradas y no hace falta guardar nada de lo actual. Se decidió dejarlo para antes del lanzamiento.
2. Antes de que entre el primer cliente real que pague: activar copias de seguridad automáticas en Supabase (confirmar plan y retención) y probar una restauración.
3. Antes de lanzar: separar la base de desarrollo de la de producción. Estado al 2026-12-23: en el computador de Juan, `.env.development.local` hace que `next dev` use la base de pruebas (`qrhkzlzblaknzsxqfney`) sin correo, Telegram, videollamadas, hoja de Google, estadísticas ni IA. Falta: que cada colaborador tenga ese archivo y que las vistas previas de Netlify dejen de usar `compaz-prod` (comprobado: hoy la usan). Toda migración se aplica primero en la base de pruebas. Detalle en `docs/entorno-de-pruebas-y-respaldos.md`.
4. Mientras tanto, toda migración solo AGREGA tablas o columnas, nunca cambia ni borra lo existente (para poder volver al código viejo).
5. Cuando se registren los primeros compitas reales, repetir la pregunta de qué datos hay que respaldar.

## 6b. El sistema se explica solo (obligatorio, decidido 2026-11-10)
Cuando el sistema frena algo (plazo entre envíos, máximo de intentos, límite diario, alerta que no se repite) debe decir qué pasó, por qué existe la regla y cuándo o cómo seguir. Nunca "espera un momento" a secas. Toda restricción nueva se agrega al `CATALOGO` de `lib/esperas.ts` (con su razón) y todo mensaje de espera se arma con `explicarEspera`; la prueba de guardia de `tests/55-esperas.test.ts` falla si una ruta responde 429 sin usarlo. El panel lista todas las reglas en Más, "Límites y esperas" (`GET /api/admin/esperas`). Además, si un mensaje promete algo ("avisamos al equipo"), el sistema debe hacerlo de verdad.
**Poco texto a la vista (decidido 2026-11-10):** lo visible es UNA línea corta (qué pasó y cuándo seguir: `resumen`); la razón (`porQue`) y cualquier explicación larga van detrás de un ⓘ (`components/ui/InfoBoton.tsx`), no en párrafos. Las rutas con 429 responden con `errEspera` (`error` corto + `porQue`) y las pantallas muestran el ⓘ. En Telegram, que no tiene ⓘ, la razón va en un bloque desplegable (`esperaTelegram`, `<blockquote expandable>`). Los párrafos de introducción de una pantalla también se esconden tras un ⓘ.

## 6c. El manual del equipo no se queda atrás (obligatorio, 2026-11-10)
Toda pantalla nueva del panel, todo permiso nuevo y toda regla de espera nueva debe quedar explicada en el manual (`lib/manual.ts`, Más, Manual). Permisos y límites se arman solos desde sus catálogos; las pantallas se agregan a `PANTALLAS_PANEL` con su entrada escrita. `tests/60-manual.test.ts` falla si una pantalla o un permiso queda sin explicar, y también si un plazo del manual ya no coincide con Ajustes (si cambias un valor por defecto, actualiza el texto del manual).

## 6d. Emojis solo en Telegram (decidido 2026-11-12)
Los emojis se usan ÚNICAMENTE en los mensajes y botones de Telegram y en las estrellas ⭐ de la calificación de 1 a 5. En la web, el portal, el panel y los correos NO hay emojis: se usa texto o iconos de línea (SVG, como `Icono` en `components/ui/Proximamente.tsx` o `IconoPersona`). Se permiten símbolos de texto como flechas, ©, ⓘ, ★ y ✓. La landing (`app/page.tsx`) queda fuera por ahora: no se toca. `tests/84-sin-emojis.test.ts` lo vigila.

## 6e. Versión del sistema (decidido 2026-11-12)
La versión vive en `lib/version.ts` (una sola fuente) y se ve en el panel. Al cerrar un cambio relevante se sube (mayor: lanzamiento o cambio grande; menor: función nueva; parche: arreglo), se actualiza `package.json` y se anota arriba en `docs/versiones.md`. `tests/85-version.test.ts` falla si no coinciden. Hoy: 1.0.0-beta.1; sale de beta tras una o dos semanas de uso real sin sorpresas.

## 6f. Bitácora de incidentes (obligatorio, decidido 2026-11-17)
Todo incidente en producción (caída, bloqueo, gasto anormal, dato mal guardado, estado que atrapa a un usuario) se anota en `docs/incidentes.md` el mismo día: impacto, línea de tiempo, causa raíz, cómo se detectó, arreglo, lo que no se pudo comprobar y lo pendiente. Sin buscar culpables: es lo que se le entrega a quien herede el proyecto. El detalle de cada cambio sigue en `docs/versiones.md`; la entrada de la bitácora enlaza a la versión del arreglo.

## 6g. Los reportes NO van por WhatsApp (obligatorio, decidido 2026-12-01)
Compaz no envía reportes de visita por WhatsApp. El cliente los lee en su portal (y recibe avisos por los canales del sistema). Ningún texto de la landing, del chat, de la FAQ, de los correos, del prototipo ni de la documentación (`PRODUCT.md`, `DESIGN.md`, `docs/`) debe decir ni insinuar que el reporte llega por WhatsApp. WhatsApp solo se menciona como canal de CONTACTO (hablar con el equipo, teléfono de postulación), nunca como canal de reportes. Al tocar cualquier texto sobre reportes, buscar «WhatsApp» cerca y corregirlo.

## 7. Cómo agregar o quitar a alguien del panel (recordar siempre)
Hay dos tipos de persona y cada uno tiene su ruta:
1. **Administrador (acceso total):** se agrega o quita SOLO en la variable `ADMIN_EMAILS` de Netlify (correos separados por coma, y también en `.env.local` para pruebas locales). Después hay que volver a desplegar para que el servidor la lea. La lista de la base (`admin_emails`, que usa el tiempo real) se copia sola en la limpieza diaria de las 3 am; para verla al instante, llamar a `POST /api/cron/limpieza` con la cabecera `x-cron-secret`. Nunca editar la tabla `admin_emails` a mano: la siguiente limpieza la deja igual a `ADMIN_EMAILS`.
2. **Colaborador (acceso limitado):** lo gestiona un administrador por `/api/admin/equipo` (GET lista, POST invita con sus permisos, PATCH cambia permisos o desactiva). Cada permiso se activa o apaga por separado y todo queda en `equipo_historial`. Un colaborador nunca puede dar permisos, ni a sí mismo. La pantalla está en el panel: Más, Equipo y permisos (/panel?sec=mas&mas=equipo).
Código: `lib/permisos.ts`, `lib/equipo.ts`, `lib/admins.ts`. Toda ruta nueva de `/api/admin` debe llamar a `requierePermiso('...')` y registrarse en `tests/37-permisos.test.ts` (si no, la suite falla).

---

## Arquitectura de referencia

- `lib/design.ts` — tokens de diseño (colores, spacing, z-index)
- `lib/api.ts` — helpers de respuesta HTTP estándar
- `lib/auth.ts` — autenticación y roles
- `lib/compitas.ts` — lógica de negocio: compitas
- `lib/solicitudes.ts` — lógica de negocio: solicitudes de entrevista
- `lib/usuarios.ts` — lógica de negocio: usuarios/clientes
- `lib/cmc-compitas.ts` — Compitas habilitadas en el CMC → `compitas` (ver `docs/cmc/compitas-desde-cmc.md`)
- `lib/telegram.ts` — envío de mensajes por Telegram
- `lib/resend.ts` — envío de emails
- `lib/daily.ts` — salas de videollamada
- `types/index.ts` — todos los tipos TypeScript
- `docs/schema.sql` — schema completo de la BD con comentarios
- `docs/api.md` — referencia de todos los endpoints
- `docs/flows.md` — flujos de negocio en lenguaje llano

---

@AGENTS.md
