/* eslint-disable */
// Botón «Ayuda» del portal: el cliente escribe, cae en la Bandeja, el equipo responde y el cliente lo lee en su portal con aviso por correo.
import { db, net, limpiar, req, session, mkCliente, mkCompita, emailsA, tgPara } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { enviarMensajeAyuda, mensajesDeAyuda, responderAyudaDeTarea } from '@/lib/ayuda-portal'
import { MAX_AYUDA_HORA, rutaAyuda } from '@/lib/ayuda-portal-tipos'
import { cargarBandeja } from '@/lib/panel-bandeja'
import { TODOS, NINGUNO } from '@/lib/permisos-catalogo'
import type { Actor } from '@/lib/permisos'
import { POST } from '@/app/api/portal/ayuda/route'

beforeEach(limpiar)
const actor = (p?: any): Actor => ({ id: 'u1', correo: 'luis@compaz.test', rol: p ? 'colaborador' : 'admin', permisos: p ? { ...NINGUNO, ...p } : { ...TODOS } })
const pausa = () => new Promise((r) => setTimeout(r, 3)) // que dos mensajes no caigan en el mismo milisegundo
const flags = () => db.rows('admin_flags').filter((f: any) => f.tipo === 'ayuda_portal')
const cli = () => { const c = mkCliente({ nombre: 'Carolina Rojas' }); return { c, yo: { id: c.id, nombre: 'Carolina Rojas' } } }

describe('el cliente escribe desde Ayuda', () => {
  test('sin sesión o bloqueado no entra; con sesión queda guardado', async () => {
    const pedir = (b: any) => POST(req('/api/portal/ayuda', { json: b }) as any)
    session.user = null; assert.equal((await pedir({ tema: 'plan', texto: 'Hola' })).status, 401)
    const b = mkCliente({ plan: 'bloqueado' }); session.user = { id: b.id, email: b.email } as any; assert.equal((await pedir({ tema: 'plan', texto: 'Hola' })).status, 401)
    const c = mkCliente(); session.user = { id: c.id, email: c.email, user_metadata: { nombre: 'Ana' } } as any
    assert.equal((await pedir({ tema: 'plan', texto: '¿Cuándo vence?' })).status, 200)
    assert.equal(db.rows('mensajes_ayuda')[0].usuario_id, c.id)
  })
  test('un problema con una visita es urgente y suena, sin llevar el texto; lo demás espera en la Bandeja', async () => {
    const { yo } = cli()
    await enviarMensajeAyuda(yo, 'plan', 'Tengo una duda privada'); assert.equal(tgPara(999).length, 0); assert.equal(flags()[0].prioridad, 2)
    await enviarMensajeAyuda(yo, 'visita', 'Mi mamá se cayó <ayer>'); assert.equal(tgPara(999).length, 1); assert.equal(flags()[1].prioridad, 1)
    const fuera = JSON.stringify([tgPara(999), db.rows('actividad_admin'), flags(), db.rows('eventos')])
    assert.doesNotMatch(fuera, /se cayó|duda privada/, 'el texto solo vive en mensajes_ayuda')
  })
  test('el mismo tema abierto se suma a la misma tarea; otro tema abre otra', async () => {
    const { yo } = cli()
    assert.deepEqual(await enviarMensajeAyuda(yo, 'plan', 'uno'), { ok: true, agregado: false })
    assert.deepEqual(await enviarMensajeAyuda(yo, 'plan', 'dos'), { ok: true, agregado: true })
    await enviarMensajeAyuda(yo, 'otra', 'tres'); assert.equal(flags().length, 2)
  })
  test('rechaza tema inventado, texto vacío o muy largo', async () => {
    const { yo } = cli()
    for (const [t, x] of [['toString', 'a'], [null, 'a'], ['plan', '  '], ['plan', 'x'.repeat(1501)]] as any) assert.equal((await enviarMensajeAyuda(yo, t, x) as any).status, 400)
    assert.equal(db.rows('mensajes_ayuda').length, 0); assert.equal(flags().length, 0)
  })
  test(`más de ${MAX_AYUDA_HORA} por hora se frena y se explica; pasada la hora vuelve`, async () => {
    const { yo } = cli()
    for (let i = 0; i < MAX_AYUDA_HORA; i++) assert.equal((await enviarMensajeAyuda(yo, 'plan', `m${i}`)).ok, true)
    const r = await enviarMensajeAyuda(yo, 'plan', 'otro') as any
    assert.equal(r.ok, false); assert.match(r.espera.resumen, /Podrás escribir de nuevo/); assert.ok(r.espera.porQue)
    assert.equal((await enviarMensajeAyuda(yo, 'plan', 'después', new Date(Date.now() + 61 * 60_000))).ok, true)
  })
})

describe('el equipo responde', () => {
  test('la Bandeja muestra el texto y el botón solo a quien puede atender', async () => {
    const { yo } = cli(); await enviarMensajeAyuda(yo, 'plan', 'No veo mi pago, escríbeme a ana@gmail.com')
    const con = (await cargarBandeja(actor({ atender: true }))).find((t) => t.tipo === 'ayuda_portal')!
    assert.equal((con.accion as any).a, 'cliente'); assert.match(con.nota, /No veo mi pago/); assert.doesNotMatch(con.nota, /ana@gmail/, 'sin permiso de contactos no ve el correo')
    const sin = (await cargarBandeja(actor({ monitorear: true }))).find((t) => t.tipo === 'ayuda_portal')!
    assert.doesNotMatch(JSON.stringify(sin), /No veo mi pago/); assert.notEqual(sin.accion?.tipo, 'responder')
  })
  test('la respuesta llega al portal, a la campana y por correo (sin su texto), y cierra la tarea una sola vez', async () => {
    const { c, yo } = cli(); await enviarMensajeAyuda(yo, 'plan', 'Hola')
    assert.equal((await mensajesDeAyuda(c.id))[0].abierto, true)
    await pausa(); const f = flags()[0]; const r = await responderAyudaDeTarea(actor(), f.id, 'Tu plan vence el lunes')
    assert.deepEqual(r, { ok: true, correo: true })
    const m = await mensajesDeAyuda(c.id); assert.deepEqual(m.map((x) => [x.autor, x.abierto]), [['cliente', false], ['equipo', false]])
    const correo = emailsA(c.email); assert.equal(correo.length, 1); assert.equal(correo[0].subject, 'Respondimos tu mensaje')
    assert.match(correo[0].html, /Hola, Carolina\./); assert.match(correo[0].html, /\/portal\?ayuda=1/); assert.doesNotMatch(correo[0].html, /vence el lunes/)
    assert.equal(db.rows('novedades_cliente')[0].ruta, rutaAyuda())
    assert.equal((await responderAyudaDeTarea(actor(), f.id, 'Otra vez') as any).status, 409); assert.equal(emailsA(c.email).length, 1)
    await pausa()
    // Si vuelve a escribir del mismo tema, es una tarea nueva.
    assert.deepEqual(await enviarMensajeAyuda(yo, 'plan', 'Gracias, ¿y cómo renuevo?'), { ok: true, agregado: false })
  })
  test('si el correo falla, la respuesta queda igual en el portal', async () => {
    const { c, yo } = cli(); await enviarMensajeAyuda(yo, 'otra', 'Hola'); net.resendFail = true
    assert.deepEqual(await responderAyudaDeTarea(actor(), flags()[0].id, 'Listo'), { ok: true, correo: false })
    assert.equal((await mensajesDeAyuda(c.id)).length, 2)
  })
  test('sin contactos en la respuesta, y no sirve para tareas de otro tipo', async () => {
    const { yo } = cli(); await enviarMensajeAyuda(yo, 'otra', 'Hola')
    assert.equal((await responderAyudaDeTarea(actor(), flags()[0].id, 'Llama al 0412 123 45 67') as any).status, 400); assert.equal(flags()[0].resuelto, false)
    const k = mkCompita(); const o = db.seed('admin_flags', { entidad_tipo: 'compita', entidad_id: k.id, tipo: 'duda_sin_resolver', nota: 'x', resuelto: false })
    assert.equal((await responderAyudaDeTarea(actor(), o.id, 'Hola') as any).status, 404)
  })
})

test('un cliente solo ve lo suyo', async () => {
  const a = cli(), b = cli(); await enviarMensajeAyuda(a.yo, 'otra', 'de A'); await enviarMensajeAyuda(b.yo, 'otra', 'de B')
  assert.deepEqual((await mensajesDeAyuda(a.c.id)).map((m) => m.texto), ['de A'])
})
test('la tabla queda cerrada al navegador, y al borrar los datos de la cuenta se borran los mensajes', async () => {
  const sql = readFileSync('supabase/migrations/20261223_mensajes_ayuda.sql', 'utf8')
  assert.match(sql, /enable row level security/); assert.match(sql, /revoke all on table public\.mensajes_ayuda from anon, authenticated/)
  assert.match(readFileSync('lib/cuenta-eliminar.ts', 'utf8'), /from\('mensajes_ayuda'\)\.delete\(\)\.eq\('usuario_id', id\)/)
})
