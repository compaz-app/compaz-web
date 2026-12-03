/* eslint-disable */
// Contrato electrónico del cliente: texto con números de Ajustes, aceptación con constancia que no se duplica, nueva versión = nueva aceptación,
// exentos, estado del portal y guardia del servidor (sin contrato aceptado no se agenda).
import { db, limpiar, req, session, mkCliente, mkCompita, mkVisita } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { GET as contratoGet, POST as contratoPost } from '@/app/api/contrato/route'
import { PUT as fechaPut } from '@/app/api/visita/fecha/route'
import { POST as nueva } from '@/app/api/visita/nueva/route'
import { rellenarContrato, contratoRequerido, textoContratoCliente, hashContrato, CONTRATO_CLIENTE_VERSION } from '@/lib/contratos'
import { estadoDelCliente } from '@/lib/estado-cliente'
import { setAjuste } from '@/lib/ajustes'

beforeEach(limpiar)
const como = (u: any) => { session.user = { id: u.id, email: u.email } }
const aceptar = (version: string = CONTRATO_CLIENTE_VERSION, headers: Record<string, string> = {}) =>
  contratoPost(req('/api/contrato', { method: 'POST', json: { version }, headers }))
/** Un cliente que sí debe aceptar el contrato (los exentos son los anteriores a los contratos). */
const clienteConContrato = (o: Record<string, any> = {}) => { const compita = mkCompita({ telegram_chat_id: '9801' }); return { compita, c: mkCliente({ compita_id: compita.id, contrato_exento: false, ...o }) } }
const filas = () => db.rows('contratos_aceptados')

describe('el texto', () => {
  test('rellenarContrato pone los números y no deja llaves', () => {
    assert.equal(rellenarContrato('tope USD {{TOPE_USD}} y {{MESES_NO_CONTRATAR}} meses', { topeUsd: 150, mesesNoContratar: 6 }), 'tope USD 150 y 6 meses')
  })
  test('el tope y los meses salen de Ajustes y no quedan llaves ni espacios en blanco en el texto', async () => {
    const t = await textoContratoCliente()
    const todo = JSON.stringify(t)
    assert.ok(!todo.includes('{{'), 'quedó una llave sin rellenar')
    assert.ok(!todo.includes('[___]'), 'quedó un espacio en blanco')
    assert.ok(todo.includes('USD 150'))
    assert.equal(t.provisional, true)
    assert.ok(t.secciones.length >= 15)
  })
  test('si cambia el tope en Ajustes cambia el texto y su hash', async () => {
    const antes = await textoContratoCliente()
    await setAjuste({ clave: 'contrato_tope_usd', valor: 400, actor: 'admin:a' })
    const despues = await textoContratoCliente()
    assert.ok(JSON.stringify(despues).includes('USD 400'))
    assert.notEqual(antes.hash, despues.hash)
  })
  test('el hash es estable para el mismo texto', async () => {
    const t = await textoContratoCliente()
    assert.equal(hashContrato(t), t.hash)
    assert.equal((await textoContratoCliente()).hash, t.hash)
  })
  test('la nota de cambios de los borradores no llega al texto del cliente', async () => {
    const todo = JSON.stringify(await textoContratoCliente())
    assert.ok(!/CAMBIO|NUEVA:|PENDIENTE DE ABOGADO|BORRADOR/.test(todo))
  })
})

describe('a quién le toca', () => {
  test('solo si la columna dice expresamente false', () => {
    assert.equal(contratoRequerido({ contrato_exento: false }), true)
    assert.equal(contratoRequerido({ contrato_exento: true }), false)
    assert.equal(contratoRequerido({}), false)
    assert.equal(contratoRequerido(null), false)
  })
})

describe('/api/contrato', () => {
  test('sin sesión da 401', async () => {
    session.user = null
    assert.equal((await contratoGet()).status, 401)
    assert.equal((await aceptar()).status, 401)
  })
  test('GET dice que le toca aceptar y trae el texto', async () => {
    const { c } = clienteConContrato(); como(c)
    const d = (await (await contratoGet()).json()).data
    assert.equal(d.requerido, true); assert.equal(d.aceptado, false)
    assert.equal(d.texto.version, CONTRATO_CLIENTE_VERSION)
  })
  test('aceptar guarda la constancia: versión, hash, copia del texto, anexos, IP y navegador', async () => {
    const { c } = clienteConContrato({ pais: 'Chile', plan: 'quincenal' }); como(c)
    const r = await aceptar(CONTRATO_CLIENTE_VERSION, { 'x-forwarded-for': '203.0.113.9, 10.0.0.1', 'user-agent': 'PruebaNavegador/1.0' })
    assert.equal(r.status, 200)
    assert.equal(filas().length, 1)
    const f = filas()[0]
    assert.equal(f.persona_tipo, 'cliente'); assert.equal(f.persona_id, c.id)
    assert.equal(f.version, CONTRATO_CLIENTE_VERSION)
    assert.equal(f.texto_hash, (await textoContratoCliente()).hash)
    assert.ok(Array.isArray(f.texto.secciones) && f.texto.secciones.length > 10)
    assert.equal(f.anexos.datos_cliente.pais, 'Chile'); assert.equal(f.anexos.plan.plan, 'quincenal')
    assert.equal(f.ip, '203.0.113.9'); assert.equal(f.navegador, 'PruebaNavegador/1.0')
    assert.ok(db.rows('eventos').some((e) => e.tipo === 'contrato_aceptado' && e.entidad_id === c.id))
  })
  test('aceptar dos veces no duplica la fila', async () => {
    const { c } = clienteConContrato(); como(c)
    await aceptar(); const r = await aceptar()
    assert.equal(r.status, 200); assert.equal((await r.json()).data.yaAceptado, true)
    assert.equal(filas().length, 1)
  })
  test('si el contrato cambió mientras lo leía (otra versión en pantalla) no se acepta a ciegas', async () => {
    const { c } = clienteConContrato(); como(c)
    const r = await aceptar('0.9-vieja')
    assert.equal(r.status, 409); assert.equal(filas().length, 0)
  })
  test('sin versión en el cuerpo da 400', async () => {
    const { c } = clienteConContrato(); como(c)
    assert.equal((await contratoPost(req('/api/contrato', { method: 'POST', json: {} }))).status, 400)
  })
})

describe('cada versión nueva exige aceptar de nuevo', () => {
  test('haber aceptado una versión anterior no vale: vuelve a quedar pendiente', async () => {
    const { c } = clienteConContrato(); como(c)
    db.seed('contratos_aceptados', { persona_tipo: 'cliente', persona_id: c.id, version: '0.9-vieja', texto_hash: 'x', texto: {}, anexos: {} })
    const d = (await (await contratoGet()).json()).data
    assert.equal(d.aceptado, false); assert.equal(d.requerido, true)
  })
})

describe('el portal y la guardia del servidor', () => {
  test('tras la ficha y antes de agendar, el estado es «contrato»; al aceptar pasa a «agendar_visita»', async () => {
    const { c, compita } = clienteConContrato(); mkVisita(c, compita, { estado: 'pre_visita', fecha_programada: null })
    assert.equal((await estadoDelCliente(c.id)).codigo, 'contrato')
    como(c); await aceptar()
    assert.equal((await estadoDelCliente(c.id)).codigo, 'agendar_visita')
  })
  test('sin ficha completa sigue siendo «ficha»: el contrato viene después', async () => {
    const { c, compita } = clienteConContrato({ terminos_aceptados_en: null }); mkVisita(c, compita, { estado: 'pre_visita', fecha_programada: null })
    assert.equal((await estadoDelCliente(c.id)).codigo, 'ficha')
  })
  test('un cliente exento sigue directo a «agendar_visita»', async () => {
    const { c, compita } = clienteConContrato({ contrato_exento: true }); mkVisita(c, compita, { estado: 'pre_visita', fecha_programada: null })
    assert.equal((await estadoDelCliente(c.id)).codigo, 'agendar_visita')
  })
  test('sin contrato aceptado, pedir la fecha da 409 y con el contrato aceptado ya no lo bloquea', async () => {
    const { c, compita } = clienteConContrato()
    const v = mkVisita(c, compita, { estado: 'pre_visita', direccion: 'Av. Principal, Caracas', contacto_nombre: 'Rosa', contacto_tel: '+58 414 000 0000' })
    como(c)
    const cuerpo = { visita_id: v.id, fecha_programada: new Date(Date.now() - 4 * 3600_000 + 2 * 86400_000).toISOString().slice(0, 10), hora_inicio: '10:00', hora_fin: '12:00' }
    const sin = await fechaPut(req('/api/visita/fecha', { method: 'PUT', json: cuerpo }))
    assert.equal(sin.status, 409); assert.match((await sin.json()).error, /contrato/i)
    await aceptar()
    const con = await fechaPut(req('/api/visita/fecha', { method: 'PUT', json: cuerpo }))
    assert.notEqual(con.status, 409)
  })
  test('crear la siguiente visita sin contrato aceptado da 409', async () => {
    const { c, compita } = clienteConContrato(); mkVisita(c, compita, { estado: 'terminada', fin: new Date().toISOString() })
    como(c)
    const r = await nueva()
    assert.equal(r.status, 409); assert.match((await r.json()).error, /contrato/i)
    await aceptar()
    assert.equal((await nueva()).status, 200)
  })
})
