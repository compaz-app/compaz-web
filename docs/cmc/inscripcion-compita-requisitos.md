# Inscripción del compita: qué se pide ya (para el CMC)

Fecha: 2026-12-10. Versión del sistema: 1.8.0-beta.1.
Para Luis: antes de agregar o pedir un requisito en el CMC, revisa esta lista. Lo que ya pide la planilla de inscripción NO se vuelve a pedir en el CMC; el CMC lo lee del sistema.

## Qué pide hoy la planilla (`/onboarding`, con invitación)

Pantalla de inicio «Antes de empezar» y luego 3 pantallas.

1. **Tus datos**: nombre completo, correo, WhatsApp (selector de código móvil 0412, 0422, 0414, 0424, 0416, 0426 + 7 números; se guarda como `+58…`), zonas de cobertura (estado y municipio) y foto de perfil.
2. **Lo que ofreces**: «Sobre ti» (incluye cualquier habilidad especial), servicios, y horarios libres (mínimo 2 horas por semana, hora de Venezuela).
3. **Verificación**:
   - Cédula: V o E y número (6 a 9 dígitos), único en el sistema (una cédula no se puede registrar dos veces).
   - Foto de la cédula (solo imagen).
   - Certificado de antecedentes penales (PDF o foto), OBLIGATORIO.
   - Redes sociales (Instagram, Facebook, X): NO obligatorias, pero deben ser públicas; si se escribe un enlace, debe ser de esa red.
   - 2 referencias laborales recientes: nombre, teléfono móvil y cargo; los teléfonos deben ser distintos.
   - Declaración de veracidad (casilla obligatoria). El texto es PROVISIONAL (`provisional-1`), pendiente de revisión legal.

Después, el compita activa Telegram y, tras la aprobación del equipo, acepta el acuerdo en `/acuerdo` (pantalla aparte, versión `1.1-provisional`).

## Qué NO se pide en el registro (y dónde va)

- Video de YouTube y guía para grabarlo: se movieron a **Mi perfil** (`/compita/perfil`), después de registrarse.
- Servicios «Próximamente» (voluntariado, mascotas): también en Mi perfil.
- El campo «Habilidades especiales» ya no existe: se escribe en «Sobre ti».

## Dónde queda cada dato (no duplicar)

| Dato | Dónde |
|---|---|
| Nombre, correo, teléfono, zona, descripción, servicios, horarios, foto | tabla `compitas` |
| Cédula, rutas de los documentos, redes, referencias, aceptación de la declaración | tabla `compita_verificacion` (RLS activo, sin políticas: solo el servidor la lee) |
| Foto de cédula y antecedentes | bucket PRIVADO `documentos-compitas` (el panel los abre con enlaces que duran 5 minutos, solo administrador raíz) |

Para el CMC: la verificación de identidad NO está en `compitas`. Si el CMC necesita saber si alguien ya subió cédula o antecedentes, debe pedirlo al sistema (hoy solo hay lectura en `GET /api/admin/verificacion-compita?id=`, permiso `raiz`); no debe pedírselo otra vez al compita ni guardar una copia aparte.

## Reglas que ya valida el sistema

- Cada pantalla valida lo suyo antes de pasar a la siguiente; el envío al servidor ocurre solo al final.
- Los documentos se suben al elegirlos, con revisión automática (rechaza fotos muy pequeñas, oscuras o muy borrosas). No detecta fotos de una pantalla: eso lo revisa el equipo.
- Tope de 10 subidas por hora por invitación.
- El registro exige invitación (token) en todos los endpoints; sin él, el servidor rechaza.

## Para el equipo en el panel

«Más, Ver como…» ahora es un menú de atajos: la planilla de inscripción en vista previa (no sube ni registra nada), el perfil de ejemplo, las pantallas públicas, el mapa del sistema y las personas más recientes. La prueba `tests/142-ver-como-al-dia.test.ts` falla si se agrega una pantalla sin su atajo.

## Pendientes conocidos (no asumir que están)

- Botón del panel «no se ve bien, pide otra foto».
- Mostrar en la pantalla de Telegram una invitación a agregar el video desde el perfil.
- La página `/privacidad` aún no menciona cédula ni antecedentes.
- Los compitas ya existentes no tienen datos de verificación.
- Umbrales de calidad de foto calibrados con imágenes sintéticas, no con fotos reales.
- Texto legal de la declaración pendiente de revisión por un abogado.
