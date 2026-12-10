/* eslint-disable */
// Los perfiles de compitas de demostración (datos ficticios) no se enseñan a los clientes salvo que el ajuste lo diga: un cliente real podría pedirle una entrevista a
// alguien que no existe. Apagado por defecto; si no se puede leer el ajuste, se ocultan.
import { db, session, limpiar, req, mkCompita, mkCliente } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { getCompitasActivas, getCompitaById, mostrarDemos } from '@/lib/compitas'
import { defAjuste, limpiarCacheAjustes } from '@/lib/ajustes'
import { POST as crear } from '@/app/api/solicitudes/route'

beforeEach(limpiar)
const HORAS = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }]
const encender = () => { db.seed('ajustes', { clave: 'mostrar_demos', valor: 1, actualizado_por: 'pruebas' }); limpiarCacheAjustes() }
const nombres = async () => (await getCompitasActivas()).map((c) => c.nombre).sort()

describe('el ajuste', () => {
  test('existe, está apagado por defecto, solo admite 0 o 1, es de los reservados al administrador y explica qué hace', () => {
    const d = defAjuste('mostrar_demos')!
    assert.ok(d); assert.equal(d.defecto, 0); assert.equal(d.min, 0); assert.equal(d.max, 1)
    assert.match(d.explica, /no son personas/); assert.match(d.explica, /No borra nada/)
    assert.match(readFileSync('lib/ajustes.ts', 'utf8'), /'portal_nuevo', 'llegada_foto_obligatoria', 'mostrar_demos'/)
  })
})

describe('qué ven los clientes', () => {
  test('apagado (lo normal): solo los reales; encendido: también los de demostración', async () => {
    mkCompita({ nombre: 'Real', horarios_disponibles: HORAS })
    mkCompita({ nombre: 'Demo', es_demo: true, horarios_disponibles: [] })
    assert.equal(await mostrarDemos(), false)
    assert.deepEqual(await nombres(), ['Real'])
    encender()
    assert.equal(await mostrarDemos(), true)
    assert.deepEqual(await nombres(), ['Demo', 'Real'])
  })
  test('el perfil individual de un demo no se entrega mientras estén ocultos', async () => {
    const d = mkCompita({ nombre: 'Demo', es_demo: true }); const r = mkCompita({ nombre: 'Real' })
    assert.equal(await getCompitaById(d.id), null); assert.equal((await getCompitaById(r.id))?.nombre, 'Real')
    encender(); assert.equal((await getCompitaById(d.id))?.nombre, 'Demo')
  })
  test('no se le puede pedir nada a un demo: el servidor lo rechaza aunque alguien conozca su enlace', async () => {
    const cli = mkCliente({ email: 'c@mail.test' }); session.user = { id: cli.id, email: cli.email }
    const d = mkCompita({ es_demo: true, telegram_chat_id: '1', horarios_disponibles: HORAS })
    const pedir = () => crear(req('/api/solicitudes', { json: { compita_id: d.id, mensaje: 'hola', slots_propuestos: [new Date(Date.now() + 3600_000).toISOString()] } }))
    const r = await pedir(); assert.equal(r.status, 409); assert.match((await r.json()).error, /no está disponible por ahora/)
    assert.equal(db.rows('solicitudes').length, 0)
    encender(); assert.equal((await pedir()).status, 200, 'encendido, un demo se comporta como siempre')
  })
  test('si el ajuste no se puede leer, se ocultan (nunca se enseña un perfil falso por error)', async () => {
    mkCompita({ nombre: 'Demo', es_demo: true })
    db.fail['ajustes:select'] = 5
    assert.equal(await mostrarDemos(), false)
  })
})

describe('las pantallas', () => {
  test('el marketplace y el formulario de solicitud respetan el ajuste', () => {
    const m = readFileSync('app/compitas/page.tsx', 'utf8')
    assert.match(m, /await mostrarDemos\(\)/); assert.match(m, /!c\.es_demo \|\| demos/); assert.match(m, /es_demo, foto_url/)
    assert.match(readFileSync('app/solicitar/page.tsx', 'utf8'), /c\.es_demo && !\(await mostrarDemos\(\)\)/)
  })
})

describe('el interruptor en Ajustes', () => {
  test('va arriba, aparte, solo lo mueve el administrador y no se repite en la lista', () => {
    const t = readFileSync('components/panel/mas/Ajustes.tsx', 'utf8')
    assert.match(t, /interruptor=\{\{ etiqueta: 'Mostrar compitas de demostración'/)
    assert.match(t, /esAdmin && puedeEditar/); assert.match(t, /a\.clave !== 'mostrar_demos'/)
    assert.ok(t.indexOf('Mostrar compitas de demostración') < t.indexOf('<AjustesForm'))
  })
})
