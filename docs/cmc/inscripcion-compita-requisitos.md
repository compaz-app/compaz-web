# Planilla de inscripción del compita: todo lo que se pide (para el CMC)

Fecha: 2026-12-10. Versión del sistema: 1.8.0-beta.1.

**Para Luis:** esta es la lista completa de lo que el compita ya llena en la planilla de inscripción del sistema. En la preentrevista del CMC NO se vuelve a pedir nada de lo que está aquí: el CMC lo lee del sistema. La preentrevista solo debe preguntar lo que NO aparece en este documento.

## El camino completo del compita

1. **Postulación** (`/se-compita`, formulario corto de la página): nombre, WhatsApp (con selector de país) y correo. Es solo el primer contacto.
2. **Invitación**: el equipo aprueba y envía un enlace con clave de un solo uso.
3. **Planilla de inscripción** (`/onboarding`, con la invitación): lo que detalla este documento.
4. **Telegram**: el compita activa el bot con un código que le llega al correo. Hasta que lo activa, su perfil no se muestra a las familias.
5. **Aprobación del equipo** y, después, **acuerdo del compita** (`/acuerdo`, pantalla aparte; versión `1.1-provisional`).

## La planilla, pantalla por pantalla

Empieza con una pantalla «Antes de empezar» que pide tener a mano: cédula, certificado de antecedentes penales (PDF o foto), nombre y teléfono de 2 personas con quienes trabajó hace poco, y una foto de frente con buena luz. Dice que las fotos de documentos deben verse nítidas y completas y no pueden ser fotos de una pantalla; y «resérvate unos 5 minutos».

### Pantalla 1: Tus datos

| Campo | Obligatorio | Detalle |
|---|---|---|
| Nombre completo | Sí | Texto libre |
| Correo electrónico | Sí | Formato válido. Ahí llega el código para activar Telegram |
| Teléfono de WhatsApp | Sí | Selector de código móvil (0412, 0422, 0414, 0424, 0416, 0426) + 7 números. Se guarda como `+58…`. Solo lo ve el equipo, nunca las familias |
| Zonas que puede cubrir | Sí, al menos una | Estado + municipio; puede agregar varias. Lista de municipios de `lib/venezuela.ts` (`ZONAS_MUNICIPIOS`) |
| Foto de perfil | No | Con ejemplos «así sí / así no» |

### Pantalla 2: Lo que ofreces

| Campo | Obligatorio | Detalle |
|---|---|---|
| Sobre ti | Sí | Texto libre. Pide «quién eres y cualquier habilidad especial que tengas». Ya no existe el campo «Habilidades especiales» aparte |
| Servicios que ofreces | Sí, al menos uno | Casillas, ver lista abajo |
| ¿Cuándo puedes recibir llamadas de presentación? | Sí | Día + hora desde + hora hasta, en bloques de 1 hora, de 8:00 a 20:00, hora de Venezuela. Mínimo **2 horas libres por semana** (contador en pantalla). Las familias llaman 20 minutos para conocerlo |

**Servicios (los únicos que se ofrecen hoy):**
- Compañía y ocio: conversación y compañía; juegos de mesa y entretenimiento; lectura en voz alta; manualidades y actividades creativas; apoyo emocional; acompañamiento espiritual o religioso; ir a la iglesia o actividades de fe.
- Salidas y movilidad: acompañamiento a citas y consultas; paseos y caminatas; compras y mandados; trámites y diligencias.
- Actividad física y bienestar: ejercicio y movilidad adaptada; caminatas terapéuticas; yoga o meditación; fisioterapia (si tiene formación); artes marciales o deporte adaptado (si tiene formación).
- Alimentación: preparación de comidas simples; acompañamiento a comer.

### Pantalla 3: Verificación (solo la ve el equipo)

| Campo | Obligatorio | Detalle |
|---|---|---|
| Número de cédula | Sí | V o E + 6 a 9 dígitos. Única: no se puede registrar la misma cédula dos veces |
| Foto de la cédula | Sí | Solo imagen. Se sube al elegirla. Se rechazan fotos muy pequeñas, oscuras o muy borrosas |
| Certificado de antecedentes penales | **Sí** | PDF (el original descargado) o foto. Mismas revisiones de calidad |
| Redes sociales (Instagram, Facebook, X) | No (a propósito no dice «opcional») | Deben ser públicas; si se escribe un enlace, debe ser de esa red. Dice que ponerlas aumenta las posibilidades de aprobación |
| 2 referencias laborales recientes | Sí, las 2 completas | Cada una: nombre, teléfono móvil (mismo selector de código) y cargo. Los dos teléfonos deben ser distintos |
| Declaración de veracidad | Sí | Casilla: todos los datos y documentos son verdaderos y acepta las consecuencias legales si no. El texto completo es **provisional** (`provisional-1`), pendiente de revisión legal |

## Lo que NO se pide en la inscripción (está en «Mi perfil», después)

- Video de presentación en YouTube y su guía para grabarlo.
- Intereses en servicios futuros («Próximamente»: voluntariado, mascotas): solo guarda el interés, no activa nada.

## Dónde queda cada dato (no duplicar)

| Dato | Dónde |
|---|---|
| Nombre, correo, teléfono, zona, descripción, servicios, horarios, foto | tabla `compitas` |
| Cédula, rutas de los documentos, redes, referencias, aceptación de la declaración | tabla `compita_verificacion` (RLS activo, sin políticas: solo el servidor la lee) |
| Foto de cédula y antecedentes | bucket PRIVADO `documentos-compitas`; el panel los abre con enlaces de 5 minutos, solo administrador raíz |

La verificación NO está en `compitas`. Si el CMC necesita saber si alguien ya subió cédula o antecedentes, debe pedirlo al sistema (hoy hay lectura en `GET /api/admin/verificacion-compita?id=`, permiso `raiz`); no debe volver a preguntárselo al compita ni guardar una copia aparte.

## Qué puede preguntar la preentrevista sin duplicar

Todo lo anterior queda cubierto. Lo que NO está cubierto por la planilla, y por tanto sí puede ir en la preentrevista, por ejemplo: motivación, experiencia concreta cuidando adultos mayores y por cuánto tiempo, disponibilidad real de transporte, formación o cursos (primeros auxilios, enfermería), idiomas más allá de lo que escriba en «Sobre ti», expectativas y situaciones hipotéticas. Antes de agregar cualquiera, confirmar que no está ya en las tablas de arriba.

## Reglas que ya valida el sistema

- Cada pantalla valida lo suyo antes de pasar; el envío al servidor ocurre solo al final.
- Los documentos se suben al elegirlos. No se detecta una foto de una pantalla: eso lo revisa el equipo.
- Tope de 10 subidas por hora por invitación.
- Todos los endpoints exigen la invitación (token); sin ella el servidor rechaza.

## Para el equipo en el panel

«Más, Ver como…» es un menú de atajos: la planilla de inscripción en vista previa (no sube ni registra nada), «Mi perfil (después de registrarse)», las pantallas públicas, el mapa del sistema y las personas más recientes. La prueba `tests/142-ver-como-al-dia.test.ts` falla si se agrega una pantalla sin su atajo.

## Pendientes conocidos (no asumir que están)

- Botón del panel «no se ve bien, pide otra foto».
- Invitar, en la pantalla de Telegram, a agregar el video desde el perfil.
- `/privacidad` aún no menciona cédula ni antecedentes.
- Los compitas ya existentes no tienen datos de verificación.
- Umbrales de calidad de foto calibrados con imágenes sintéticas, no con fotos reales.
- Texto legal de la declaración pendiente de revisión por un abogado.
