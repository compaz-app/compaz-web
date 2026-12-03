/* eslint-disable */
// Acuerdo de vinculación del compita: enlace firmado, aceptación con constancia, y mientras no lo acepte no aparece ni recibe solicitudes.
// Más, Contratos: quién aceptó y quién no.
import { db, limpiar, req, session, net, mkCliente, mkCompita, mkVisita } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { GET as acuerdoGet, POST as acuerdoPost } from '@/app/api/acuerdo/route'
import { POST as enviarPost } from '@/app/api/admin/enviar-acuerdo/route'
import { POST as nueva } from '@/app/api/visita/nueva/route'
import { tokenAcuerdoCompita, leerTokenAcuerdoCompita, acuerdoAlDia, acuerdoRequerido, textoAcuerdoCompita, ACUERDO_COMPITA_VERSION, VIGENCIA_ENLACE_ACUERDO_DIAS } from '@/lib/contratos'
import { getCompitasActivas, getCompitaById } from '@/lib/compitas'
import { listarContratos } from '@/lib/panel-contratos'
import { estadoContrato, filtrarContratos } from '@/lib/panel-contratos-tipos'
import { avisarCompitaVerificada } from '@/lib/acciones-equipo'

beforeEach(limpiar)
const HORAS = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }, { dia: 'martes', inicio: '09:00', fin: '12:00' }]
/** Un compita que sí debe aceptar el acuerdo (los exentos son los anteriores a los contratos). */
const compitaNuevo = (o: Record<string, any> = {}) => mkCompita({ acuerdo_exento: false, telegram_chat_id: '9901', horarios_disponibles: HORAS, ...o })
const aceptar = (token: string, version: string = ACUERDO_COMPITA_VERSION, headers: Record<string, string> = {}) =>
  acuerdoPost(req('/api/acuerdo', { method: 'POST', json: { t: token, version }, headers }))
const obtener = (token: string) => acuerdoGet(req(`/api/acuerdo?t=${encodeURIComponent(token)}`))
const filas = () => db.rows('contratos_aceptados')

describe('el enlace firmado', () => {
  test('un enlace recién hecho identifica al compita', () => {
    const c = compitaNuevo()
    assert.equal(leerTokenAcuerdoCompita(tokenAcuerdoCompita(c.id)), c.id)
  })
  test('vence a los 7 días', () => {
    const c = compitaNuevo(); const hoy = Date.now()
    const t = tokenAcuerdoCompita(c.id, hoy)
    assert.equal(leerTokenAcuerdoCompita(t, hoy + (VIGENCIA_ENLACE_ACUERDO_DIAS * 86_400_000) - 1000), c.id)
    assert.equal(leerTokenAcuerdoCompita(t, hoy + (VIGENCIA_ENLACE_ACUERDO_DIAS * 86_400_000) + 1000), null)
  })
  test('si lo tocan (otro compita, otra fecha o la firma) ya no sirve', () => {
    const a = compitaNuevo(), b = compitaNuevo()
    const [id, vence, firma] = tokenAcuerdoCompita(a.id).split('.')
    assert.equal(leerTokenAcuerdoCompita(`${b.id}.${vence}.${firma}`), null)
    assert.equal(leerTokenAcuerdoCompita(`${id}.${Number(vence) + 86_400_000}.${firma}`), null)
    assert.equal(leerTokenAcuerdoCompita(`${id}.${vence}.${'0'.repeat(firma.length)}`), null)
    assert.equal(leerTokenAcuerdoCompita('basura'), null)
    assert.equal(leerTokenAcuerdoCompita(undefined), null)
  })
})

describe('el texto del acuerdo', () => {
  test('trae los plazos de Ajustes y no deja llaves ni espacios en blanco', async () => {
    const t = await textoAcuerdoCompita()
    const todo = JSON.stringify(t)
    assert.ok(!todo.includes('{{') && !todo.includes('[___]'))
    assert.ok(!/CAMBIO|NUEVA:|PENDIENTE DE|BORRADOR/.test(todo))
    assert.ok(t.secciones.length >= 14)
    assert.equal(t.provisional, true)
  })
})

describe('/api/acuerdo', () => {
  test('sin enlace válido da 410', async () => {
    assert.equal((await obtener('basura')).status, 410)
    assert.equal((await aceptar('basura')).status, 410)
  })
  test('un compita bloqueado no puede usar el enlace', async () => {
    const c = compitaNuevo({ estado: 'bloqueado' })
    assert.equal((await obtener(tokenAcuerdoCompita(c.id))).status, 410)
  })
  test('GET trae el texto y dice que le toca aceptar', async () => {
    const c = compitaNuevo()
    const d = (await (await obtener(tokenAcuerdoCompita(c.id))).json()).data
    assert.equal(d.requerido, true); assert.equal(d.aceptado, false); assert.equal(d.texto.version, ACUERDO_COMPITA_VERSION)
  })
  test('aceptar guarda la constancia, marca la versión en el compita y deja el evento', async () => {
    const c = compitaNuevo()
    const r = await aceptar(tokenAcuerdoCompita(c.id), ACUERDO_COMPITA_VERSION, { 'x-forwarded-for': '198.51.100.7', 'user-agent': 'TelegramWebview/1.0' })
    assert.equal(r.status, 200)
    assert.equal(filas().length, 1)
    const f = filas()[0]
    assert.equal(f.persona_tipo, 'compita'); assert.equal(f.persona_id, c.id); assert.equal(f.version, ACUERDO_COMPITA_VERSION)
    assert.equal(f.texto_hash, (await textoAcuerdoCompita()).hash)
    assert.equal(f.ip, '198.51.100.7'); assert.equal(f.navegador, 'TelegramWebview/1.0')
    assert.ok(String(f.sesion).startsWith('enlace:'))
    assert.equal(db.rows('compitas').find((x: any) => x.id === c.id)!.acuerdo_version, ACUERDO_COMPITA_VERSION)
    assert.ok(db.rows('eventos').some((e) => e.tipo === 'contrato_aceptado' && e.entidad_id === c.id))
  })
  test('aceptar dos veces no duplica la fila', async () => {
    const c = compitaNuevo(); const t = tokenAcuerdoCompita(c.id)
    await aceptar(t); const r = await aceptar(t)
    assert.equal((await r.json()).data.yaAceptado, true); assert.equal(filas().length, 1)
  })
  test('si el acuerdo cambió mientras lo leía no se acepta a ciegas', async () => {
    const c = compitaNuevo()
    assert.equal((await aceptar(tokenAcuerdoCompita(c.id), '0.9-vieja')).status, 409)
    assert.equal(filas().length, 0)
  })
})

describe('mientras no acepte, no aparece ni recibe solicitudes', () => {
  test('la regla pura: solo le toca si la columna dice false; al día si aceptó la vigente', () => {
    assert.equal(acuerdoRequerido({ acuerdo_exento: false }), true)
    assert.equal(acuerdoRequerido({}), false)
    assert.equal(acuerdoAlDia({ acuerdo_exento: false, acuerdo_version: null }), false)
    assert.equal(acuerdoAlDia({ acuerdo_exento: false, acuerdo_version: '0.9-vieja' }), false)
    assert.equal(acuerdoAlDia({ acuerdo_exento: false, acuerdo_version: ACUERDO_COMPITA_VERSION }), true)
    assert.equal(acuerdoAlDia({ acuerdo_exento: true }), true)
  })
  test('el listado público no lo incluye hasta que acepta, y no deja ver las columnas del acuerdo', async () => {
    const pendiente = compitaNuevo(), exento = compitaNuevo({ acuerdo_exento: true, telegram_chat_id: '9902' })
    let ids = (await getCompitasActivas()).map((c) => c.id)
    assert.ok(!ids.includes(pendiente.id)); assert.ok(ids.includes(exento.id))
    await aceptar(tokenAcuerdoCompita(pendiente.id))
    const lista = await getCompitasActivas(); ids = lista.map((c) => c.id)
    assert.ok(ids.includes(pendiente.id))
    for (const c of lista) { assert.ok(!('acuerdo_exento' in c)); assert.ok(!('acuerdo_version' in c)) }
  })
  test('su perfil público tampoco se ve', async () => {
    const c = compitaNuevo()
    assert.equal(await getCompitaById(c.id), null)
    await aceptar(tokenAcuerdoCompita(c.id))
    assert.equal((await getCompitaById(c.id))?.id, c.id)
  })
  test('a un cliente con ese compita asignado no se le crea la siguiente visita', async () => {
    const comp = compitaNuevo(); const cli = mkCliente({ compita_id: comp.id })
    mkVisita(cli, comp, { estado: 'terminada', fin: new Date().toISOString() })
    session.user = { id: cli.id, email: cli.email }
    const r = await nueva()
    assert.equal(r.status, 409)
    await aceptar(tokenAcuerdoCompita(comp.id))
    assert.equal((await nueva()).status, 200)
  })
})

describe('verificación y reenvío del enlace', () => {
  test('al verificar a un compita que debe aceptar, el aviso trae el enlace y no dice que ya aparece', async () => {
    const c = compitaNuevo({ estado: 'activo', verificado: true })
    assert.equal(await avisarCompitaVerificada(c.id), 'telegram')
    const msg = net.tg.filter((m) => m.chat === '9901').pop()!
    assert.match(msg.text, /\/acuerdo\?t=/)
    assert.doesNotMatch(msg.text, /Ya apareces/)
  })
  test('un compita exento recibe el aviso de siempre, sin enlace', async () => {
    const c = compitaNuevo({ acuerdo_exento: true, estado: 'activo', verificado: true })
    await avisarCompitaVerificada(c.id)
    const msg = net.tg.filter((m) => m.chat === '9901').pop()!
    assert.match(msg.text, /Ya apareces/); assert.doesNotMatch(msg.text, /acuerdo\?t=/)
  })
  test('el equipo puede reenviar el enlace; sin sesión de equipo da 401/403', async () => {
    const c = compitaNuevo()
    session.user = null
    assert.ok([401, 403].includes((await enviarPost(req('/api/admin/enviar-acuerdo', { method: 'POST', json: { compita_id: c.id } }))).status))
  })
})

describe('Más, Contratos', () => {
  test('estadoContrato', () => {
    assert.equal(estadoContrato({ requerido: true, versionAceptada: '1', vigente: '1' }), 'aceptado')
    assert.equal(estadoContrato({ requerido: true, versionAceptada: null, vigente: '1' }), 'pendiente')
    assert.equal(estadoContrato({ requerido: true, versionAceptada: '0', vigente: '1' }), 'desactualizado')
    assert.equal(estadoContrato({ requerido: false, versionAceptada: null, vigente: '1' }), 'exento')
  })
  test('el listado separa pendientes, aceptados y exentos, de clientes y de compitas, sin datos de contacto', async () => {
    const pend = compitaNuevo({ nombre: 'Pendiente Uno' }), ok = compitaNuevo({ nombre: 'Aceptó Dos' })
    await aceptar(tokenAcuerdoCompita(ok.id))
    const exentoCli = mkCliente({ nombre: 'Cliente Viejo', contrato_exento: true })
    const cliPend = mkCliente({ nombre: 'Cliente Nuevo', contrato_exento: false })
    const d = await listarContratos()
    const nom = (ver: any, tipo: any) => filtrarContratos(d.filas, ver, tipo).map((f) => f.nombre)
    assert.ok(nom('pendientes', 'compita').includes('Pendiente Uno')); assert.ok(!nom('pendientes', 'compita').includes('Aceptó Dos'))
    assert.ok(nom('aceptados', 'compita').includes('Aceptó Dos'))
    assert.ok(nom('pendientes', 'cliente').includes('Cliente Nuevo'))
    assert.ok(nom('exentos', 'cliente').includes('Cliente Viejo'))
    assert.ok(!JSON.stringify(d).includes('@mail.test'), 'no debe traer correos')
    assert.equal(d.vigentes.compita, ACUERDO_COMPITA_VERSION)
  })
})
