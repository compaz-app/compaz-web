/* eslint-disable */
// Verificación de identidad del compita: validación pura (cédula, rutas propias, redes, 2 referencias, declaración).
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { validarVerificacion, normalizarCedula, normalizarRed, carpetaPendiente } from '@/lib/verificacion-compita'

const carpeta = carpetaPendiente('tok-1')
const base = () => ({
  cedula_tipo: 'V', cedula_numero: '12.345.678', cedula_foto_ruta: `${carpeta}/cedula-1.webp`, antecedentes_ruta: `${carpeta}/antecedentes-1.pdf`,
  redes: { instagram: 'instagram.com/ana_g', facebook: '', x: '' },
  referencias: [{ nombre: 'Luis Pérez', telefono: '0412 123 4567', cargo: 'Gerente' }, { nombre: 'Marta Ruiz', telefono: '0414 765 4321', cargo: 'Enfermera jefe' }],
  acepta_declaracion: true,
})

describe('verificación del compita', () => {
  test('caso válido: normaliza cédula, red y teléfonos', () => {
    const r = validarVerificacion(base(), carpeta)
    assert.ok(r.ok); if (!r.ok) return
    assert.equal(r.datos.cedula, 'V-12345678')
    assert.equal(r.datos.redes.instagram, 'https://instagram.com/ana_g')
    assert.match(r.datos.referencias[0].telefono, /^\+?58/)
  })
  test('cédula y redes', () => {
    assert.equal(normalizarCedula('V', '123'), null); assert.equal(normalizarCedula('X', '12345678'), null); assert.equal(normalizarCedula('e', '1234567'), 'E-1234567')
    assert.equal(normalizarRed('instagram', 'https://evil.com/ana'), null); assert.equal(normalizarRed('x', 'twitter.com/ana'), 'https://twitter.com/ana')
  })
  test('las redes NO son obligatorias, pero un enlace que no es de esas redes se rechaza (2026-12-10)', () => {
    const sin = validarVerificacion({ ...base(), redes: {} }, carpeta); assert.ok(sin.ok); if (sin.ok) assert.deepEqual(sin.datos.redes, {})
    assert.ok(validarVerificacion({ ...base(), redes: { instagram: '', facebook: '', x: '' } }, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), redes: { instagram: 'https://evil.com/ana' } }, carpeta).ok)
  })
  test('rechaza: archivo de otro registro, 1 referencia, referencias repetidas, sin declaración', () => {
    const otro = carpetaPendiente('tok-2')
    assert.ok(!validarVerificacion({ ...base(), cedula_foto_ruta: `${otro}/cedula-1.webp` }, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), antecedentes_ruta: `${carpeta}/../x/antecedentes-1.pdf` }, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), referencias: base().referencias.slice(0, 1) }, carpeta).ok)
    const rep = base(); rep.referencias[1].telefono = rep.referencias[0].telefono
    assert.ok(!validarVerificacion(rep, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), acepta_declaracion: false }, carpeta).ok)
  })
})

// ── Revisión automática de la calidad de la foto de un documento ──
import { decidirCalidad, evaluarCalidad, MENSAJES_CALIDAD } from '@/lib/calidad-documento'

describe('calidad de la foto de un documento', () => {
  const buena = { ancho: 2000, alto: 1400, media: 160, nitidez: 1.2 }
  test('decide por tamaño, luz y nitidez, con un mensaje que dice qué hacer', () => {
    assert.ok(decidirCalidad(buena).ok)
    const chica = decidirCalidad({ ...buena, ancho: 640, alto: 480 }); assert.ok(!chica.ok && chica.motivo === 'pequena' && chica.mensaje === MENSAJES_CALIDAD.pequena)
    const oscura = decidirCalidad({ ...buena, media: 30 }); assert.ok(!oscura.ok && oscura.motivo === 'oscura')
    const borrosa = decidirCalidad({ ...buena, nitidez: 0.3 }); assert.ok(!borrosa.ok && borrosa.motivo === 'borrosa')
    assert.ok(decidirCalidad({ ...buena, nitidez: 0.9 }).ok, 'una foto algo suave pasa: es conservadora a propósito')
  })
  test('con imágenes reales: la nítida pasa y la muy borrosa se rechaza', async () => {
    const sharp = (await import('sharp')).default
    const lineas = Array.from({ length: 9 }, (_, i) => `<text x="580" y="${260 + i * 55}" font-family="Arial" font-size="34" fill="#222">REPUBLICA BOLIVARIANA V-12345678 NOMBRE APELLIDO ${i}</text>`).join('')
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000"><rect width="1600" height="1000" fill="#d8d2c4"/><rect x="150" y="150" width="1300" height="700" rx="30" fill="#f4f4f0" stroke="#555" stroke-width="4"/>${lineas}</svg>`
    const nitida = await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer()
    assert.ok((await evaluarCalidad(nitida)).ok)
    const borrosa = await sharp(nitida).blur(5).jpeg().toBuffer()
    const r = await evaluarCalidad(borrosa); assert.ok(!r.ok && r.motivo === 'borrosa')
    const oscura = await sharp(nitida).modulate({ brightness: 0.12 }).jpeg().toBuffer()
    const o = await evaluarCalidad(oscura); assert.ok(!o.ok && o.motivo === 'oscura')
    const pequena = await sharp(nitida).resize({ width: 500 }).jpeg().toBuffer()
    const p = await evaluarCalidad(pequena); assert.ok(!p.ok && p.motivo === 'pequena')
  })
  test('si no se puede analizar el archivo, se deja pasar (nunca bloquea por un fallo nuestro)', async () => {
    assert.ok((await evaluarCalidad(new Uint8Array([1, 2, 3]))).ok)
  })
})
