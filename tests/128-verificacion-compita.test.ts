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
  test('rechaza: archivo de otro registro, sin red, 1 referencia, referencias repetidas, sin declaración', () => {
    const otro = carpetaPendiente('tok-2')
    assert.ok(!validarVerificacion({ ...base(), cedula_foto_ruta: `${otro}/cedula-1.webp` }, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), antecedentes_ruta: `${carpeta}/../x/antecedentes-1.pdf` }, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), redes: {} }, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), referencias: base().referencias.slice(0, 1) }, carpeta).ok)
    const rep = base(); rep.referencias[1].telefono = rep.referencias[0].telefono
    assert.ok(!validarVerificacion(rep, carpeta).ok)
    assert.ok(!validarVerificacion({ ...base(), acepta_declaracion: false }, carpeta).ok)
  })
})
