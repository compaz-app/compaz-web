/* eslint-disable */
// Eliminar en lote: mismas reglas que la individual, una que falle no detiene las demás, tope de 25 y solo el administrador raíz.
import { db, limpiar, session, mkCliente, mkCompita, mkVisita } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { eliminarEnLote, MAX_ELIMINAR_LOTE } from '@/lib/cuenta-eliminar'
import { MAX_ELIMINAR_LOTE_UI } from '@/lib/panel-lote'

beforeEach(limpiar)

describe('eliminar en lote', () => {
  test('elimina varios compitas; el que tiene una visita abierta falla con su motivo y no frena a los demás', async () => {
    const a = mkCompita({ nombre: 'Ana' }), b = mkCompita({ nombre: 'Beto' }), c = mkCompita({ nombre: 'Cira' }), cli = mkCliente({ email: 'z@mail.test', nombre: 'Zoe' })
    mkVisita(cli, b, { estado: 'programada' })
    const r = await eliminarEnLote('compita', [a.id, b.id, c.id], 'admin@compaz.test')
    assert.deepEqual(r.map((x) => x.ok), [true, false, true])
    assert.match(r[1].motivo!, /visitas abiertas/)
  })
  test('un id repetido o que no existe se cuenta una vez y no rompe el resto', async () => {
    const a = mkCompita({ nombre: 'Ana' })
    const r = await eliminarEnLote('compita', [a.id, a.id, '00000000-0000-0000-0000-000000000000'], 'admin@compaz.test')
    assert.equal(r.length, 2); assert.equal(r[0].ok, true); assert.equal(r[1].ok, false); assert.match(r[1].motivo!, /No existe/)
  })
  test('clientes: se eliminan con la misma función individual', async () => {
    const x = mkCliente({ email: 'x@mail.test', nombre: 'X' }), y = mkCliente({ email: 'y@mail.test', nombre: 'Y' })
    const r = await eliminarEnLote('cliente', [x.id, y.id], 'admin@compaz.test')
    assert.ok(r.every((e) => e.ok))
  })
  test('el tope es 25 en el servidor y en la pantalla, y la ruta solo la usa el administrador raíz', () => {
    assert.equal(MAX_ELIMINAR_LOTE, 25); assert.equal(MAX_ELIMINAR_LOTE_UI, MAX_ELIMINAR_LOTE)
    assert.match(readFileSync('app/api/admin/eliminar-lote/route.ts', 'utf8'), /requierePermiso\('raiz', \{ peligrosa: true \}\)/)
    assert.match(readFileSync('app/panel/page.tsx', 'utf8'), /puedeEliminar=\{actor\.rol === 'admin'\}/)
  })
})

describe('ficha rediseñada', () => {
  test('Verificado, Activo y Portal nuevo son interruptores; Bloquear y Eliminar van en Acciones delicadas', () => {
    const c = readFileSync('components/panel/CuentaPersona.tsx', 'utf8')
    for (const e of ['Verificado', 'Activo', 'Portal nuevo']) assert.match(c, new RegExp(`interruptor=\\{\\{ etiqueta: '${e}'`))
    assert.match(c, /Acciones delicadas/)
    assert.match(readFileSync('components/panel/AccionCuenta.tsx', 'utf8'), /role="switch"/)
  })
})
