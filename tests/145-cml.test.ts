import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { GET, POST } from '@/app/api/admin/cml/route'
import { HistorialLead } from '@/components/panel/cml/BandejaFamilias'
import { prioridadCml } from '@/lib/cml-tipos'
import { session } from './fake-supabase-server'

test('el panel usa el contrato del puente y valida el operador elegido por un administrador', async t => {
  const env = {
    CML_PUENTE_URL: '  https://script.google.com/macros/s/puente-ficticio/exec\t', CML_PUENTE_TOKEN: '\t token-ficticio  ',
    ADMIN_EMAILS: 'panel@example.invalid', ADMIN_MFA: '',
  }
  const originales = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]))
  Object.assign(process.env, env)
  const fetchOriginal = globalThis.fetch
  const errores = t.mock.method(console, 'error', () => {})
  t.after(() => {
    globalThis.fetch = fetchOriginal
    session.user = null
    for (const [k, v] of Object.entries(originales)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  })

  const id = 'CLI-9190'
  const lead = { id, fechaEntrada: '2026-11-28', nombre: 'Familia ficticia', whatsapp: '', ubicacion: 'Ciudad de prueba', estado: 'Nuevo', responsable: '', ultimoContacto: '', proximaAccion: '', fechaProxima: '', campana: 'campana-ficticia', calificacion: '' }
  const historial = [
    { idActividad: 'demo-reciente', fechaHora: '2026-11-29T15:00:00Z', canal: 'Llamada', operador: 'Juan', resultado: 'Respondió', nota: 'Nota ficticia' },
    { idActividad: 'demo-anterior', fechaHora: '2026-11-28T15:00:00Z', canal: 'Llamada', operador: 'Lucho', resultado: 'Sin respuesta', nota: '' },
  ]
  const opciones = { responsables: ['', 'Juan', 'Lucho'], estados: ['Nuevo', 'Contactado', 'Cliente'], calificaciones: ['', 'Familia válida', 'Revisar de nuevo'], canales: ['Llamada'], resultados: ['Respondió', 'Sin respuesta'] }
  const llamadas: { accion: string; datos: Record<string, unknown> }[] = []
  let rechazar = false
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), env.CML_PUENTE_URL.trim())
    assert.equal(init?.method, 'POST')
    assert.equal(new Headers(init?.headers).get('Content-Type'), 'text/plain')
    assert.equal(init?.redirect, 'follow')
    const { token, accion, datos } = JSON.parse(String(init?.body))
    assert.equal(token, env.CML_PUENTE_TOKEN.trim())
    llamadas.push({ accion, datos })
    if (rechazar && accion === 'registrarContacto') return Response.json({ ok: false, error: 'Error interno' })
    if (accion === 'registrarContacto') historial.unshift({ idActividad: 'demo-guardado', fechaHora: '2026-11-29T16:00:00Z', canal: String(datos.canal), operador: String(datos.operador), resultado: String(datos.resultado), nota: String(datos.nota) })
    if (accion === 'asignar') lead.responsable = String(datos.responsable)
    if (accion === 'calificar') lead.calificacion = String(datos.calificacion)
    if (accion === 'actualizarEstado') {
      lead.estado = String(datos.estado)
      if (typeof datos.proximaAccion === 'string') lead.proximaAccion = datos.proximaAccion
      if (typeof datos.fechaProxima === 'string') lead.fechaProxima = datos.fechaProxima
    }
    const respuestas: Record<string, unknown> = {
      opciones, listar: [lead], ficha: { lead: { ...lead, email: 'familia@example.invalid', pais: '', beneficiario: '', parentesco: '', necesidad: '', origen: 'meta', medio: 'paid_social', observaciones: '', fechaConversion: '' }, historial },
      asignar: { idLead: id, responsable: datos.responsable }, calificar: { idLead: id, calificacion: datos.calificacion },
      registrarContacto: { idLead: id, idActividad: 'demo-guardado' }, actualizarEstado: { idLead: id, estado: datos.estado },
    }
    assert.ok(Object.hasOwn(respuestas, accion))
    return Response.json({ ok: true, data: respuestas[accion] })
  }
  const req = (input?: object, idLead?: string) => new Request(`https://panel.example.invalid/api/admin/cml${idLead ? `?idLead=${idLead}` : ''}`, input ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : undefined)
  assert.equal((await GET(req())).status, 401)
  assert.equal(llamadas.length, 0)
  session.user = { id: 'administrador-ficticio', email: env.ADMIN_EMAILS }
  const bandeja = await (await GET(req())).json()
  assert.equal(bandeja.ok, true)
  assert.equal(JSON.stringify(bandeja).includes(env.CML_PUENTE_TOKEN.trim()), false)
  assert.deepEqual(bandeja.data.opciones, opciones)
  assert.equal(errores.mock.callCount(), 0)
  assert.equal(prioridadCml(bandeja.data.leads[0], bandeja.data.hoy), 'Por calificar')
  const ficha = await (await GET(req(undefined, id))).json()
  assert.equal(ficha.data.id, id)
  assert.equal(ficha.data.ingreso, '2026-11-28')
  assert.equal(ficha.data.ingresoExacto, undefined)
  assert.equal(ficha.data.origen, 'meta')
  assert.equal(ficha.data.email, undefined)
  assert.deepEqual(ficha.data.historial.map((actividad: { id: string }) => actividad.id), ['demo-reciente', 'demo-anterior'])
  assert.deepEqual(llamadas.at(-1), { accion: 'ficha', datos: { idLead: id } })

  await t.test('la ficha muestra Otro por su canal y cuenta solo los contactos de WhatsApp', () => {
    const contacto = { ...ficha.data.historial[0], resultado: 'Otro' }
    const lead = { ...ficha.data, historial: [
      { ...contacto, id: 'otro', canal: 'Otro' },
      { ...contacto, id: 'mensaje', canal: 'WhatsApp', resultado: 'Respondió' },
      { ...contacto, id: 'llamada', canal: 'Llamada', resultado: 'Sin respuesta' },
    ] }
    const html = renderToStaticMarkup(createElement(HistorialLead, { lead, opciones, actualizar: () => {} }))
    assert.match(html, /<strong>Otro<\/strong>/)
    assert.match(html, /<span>1 WhatsApp<\/span>/)
    assert.match(html, /<span>1 llamada<\/span>/)
    assert.match(html, /<strong>WhatsApp · Respondió<\/strong>/)
  })

  await t.test('registra la fase y el HTTP sin incluir secretos ni mensajes arbitrarios', async () => {
    const enviar = globalThis.fetch
    const url = env.CML_PUENTE_URL.trim()
    const token = env.CML_PUENTE_TOKEN.trim()
    try {
      globalThis.fetch = async () => Response.json({ ok: false, error: `${url} ${token}` })
      const respuesta = await GET(req(undefined, id))
      assert.equal(respuesta.status, 502)
      const [etiqueta, linea] = errores.mock.calls.at(-1)!.arguments
      assert.equal(etiqueta, '[CML puente]')
      assert.equal(linea.includes(url), false)
      assert.equal(linea.includes(token), false)
      assert.deepEqual(JSON.parse(linea), { fase: 'puente', nombre: 'ErrorPuenteCml', mensaje: 'El puente rechazó la operación', http: 200, urlDefinida: true, tokenDefinido: true, longitudToken: token.length })
    } finally { globalThis.fetch = enviar }
  })
  const contacto = { operacion: 'contacto', id, operador: 'Lucho', canal: 'Llamada', resultado: 'Respondió', nota: 'Nota ficticia' }
  const contactoGuardado = await POST(req(contacto))
  assert.equal(contactoGuardado.status, 200)
  assert.equal((await contactoGuardado.json()).data.lead.historial[0].id, 'demo-guardado')
  assert.deepEqual(llamadas.slice(-2), [
    { accion: 'registrarContacto', datos: { idLead: id, operador: 'Lucho', canal: 'Llamada', resultado: 'Respondió', nota: 'Nota ficticia' } },
    { accion: 'ficha', datos: { idLead: id } },
  ])
  assert.equal((await POST(req({ ...contacto, operador: 'Juan' }))).status, 200)
  assert.equal(llamadas.at(-2)?.datos.operador, 'Juan')
  for (const operador of [undefined, '', 'Operador desconocido']) {
    const previas: number = llamadas.length
    assert.equal((await POST(req({ ...contacto, operador }))).status, 400)
    assert.deepEqual(llamadas.slice(previas).map(c => c.accion), ['opciones'])
  }
  rechazar = true
  const error = await POST(req(contacto))
  assert.equal(error.status, 409)
  assert.equal((await error.text()).includes('Error interno'), false)
  session.user = { id: 'visitante', email: 'visitante@example.invalid' }
  const previas = llamadas.length
  assert.equal((await POST(req(contacto))).status, 401)
  assert.equal(llamadas.length, previas)
  session.user = { id: 'administrador-ficticio', email: env.ADMIN_EMAILS }
  assert.equal((await POST(req({ operacion: 'conversion', id, confirmarPago: false }))).status, 400)
  assert.equal(llamadas.length, previas)
  const conversion = await POST(req({ operacion: 'conversion', id, confirmarPago: true }))
  assert.equal(conversion.status, 200)
  assert.equal((await conversion.json()).data.lead.estado, 'Cliente')
  assert.deepEqual(llamadas.slice(-2), [
    { accion: 'actualizarEstado', datos: { idLead: id, estado: 'Cliente', confirmarPago: true } },
    { accion: 'ficha', datos: { idLead: id } },
  ])
  lead.estado = 'Nuevo'
  const seguimiento = { operacion: 'seguimiento', id, revision: ficha.data.revision, estado: 'Contactado', responsable: 'Juan', calificacion: 'Revisar de nuevo', accion: 'Llamar', fecha: '2026-11-30' }
  assert.equal((await POST(req({ ...seguimiento, estado: 'Cliente' }))).status, 400)
  for (const [campo, cambio] of [['estado', 'Contactado'], ['responsable', 'Lucho'], ['proximaAccion', 'Volver a llamar'], ['fechaProxima', '2026-12-01']] as const) {
    const original = lead[campo]
    lead[campo] = cambio
    const desde: number = llamadas.length
    const conflicto = await POST(req(seguimiento))
    assert.equal(conflicto.status, 409)
    assert.equal((await conflicto.json()).error, 'Este lead cambió desde que lo abriste. Recarga para ver los cambios.')
    assert.deepEqual(llamadas.slice(desde).map(x => x.accion), ['opciones', 'ficha'])
    lead[campo] = original
  }
  const guardado = await POST(req(seguimiento))
  assert.equal(guardado.status, 200)
  const fresca = (await guardado.json()).data.lead
  assert.deepEqual([fresca.estado, fresca.responsable, fresca.calificacion, fresca.accion, fresca.fecha], ['Contactado', 'Juan', 'Revisar de nuevo', 'Llamar', '2026-11-30'])
  assert.deepEqual(llamadas.slice(-4), [
    { accion: 'actualizarEstado', datos: { idLead: id, estado: 'Contactado', proximaAccion: 'Llamar', fechaProxima: '2026-11-30' } },
    { accion: 'asignar', datos: { idLead: id, responsable: 'Juan' } },
    { accion: 'calificar', datos: { idLead: id, calificacion: 'Revisar de nuevo' } },
    { accion: 'ficha', datos: { idLead: id } },
  ])
})
