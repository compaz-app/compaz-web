import assert from 'node:assert/strict'
import { test } from 'node:test'
import { GET, POST } from '@/app/api/admin/cml/route'
import { enlaceWhatsapp, leadDesdeFila, type FilaLead } from '@/lib/cml-supabase'
import { errorSiguientePaso } from '@/lib/cml-tipos'
import { db, session } from './fake-supabase-server'

// CML con el interruptor de la base encendido: misma ruta y mismo contrato que la hoja, leyendo leads y escribiendo por las funciones cml_*.

const fila = (extra: Partial<FilaLead> = {}): FilaLead => ({
  id: '00000000-0000-4000-8000-000000000001', codigo: 'CLI-9101', nombre: 'Familia ficticia', telefono_e164: '+13055550142', ubicacion: 'Ciudad de prueba',
  origen: 'meta', medio: 'paid_social', campana: 'campana-ficticia', estado: 'Nuevo', calificacion: '', responsable: null,
  proxima_accion: 'Primer contacto', fecha_proxima: '2099-01-01', motivo_perdida: null, ultimo_contacto: null, fecha_conversion: null,
  ingreso_en: '2026-12-20T15:00:00Z', revision: 3, ...extra,
})

test('reglas puras: siguiente paso obligatorio y WhatsApp desde el teléfono validado', () => {
  assert.equal(errorSiguientePaso('', '2099-01-01', '2026-12-21') !== null, true)
  assert.equal(errorSiguientePaso('Llamar', '', '2026-12-21') !== null, true)
  assert.equal(errorSiguientePaso('Llamar', '2026-12-20', '2026-12-21') !== null, true)
  assert.equal(errorSiguientePaso('Llamar', '2026-12-21', '2026-12-21'), null)
  assert.equal(enlaceWhatsapp('+13055550142'), 'https://wa.me/13055550142')
  assert.equal(enlaceWhatsapp(null), null)
  assert.equal(enlaceWhatsapp('3055550142'), null, 'sin código de país no se arma un enlace que fallaría')
  const lead = leadDesdeFila(fila({ estado: 'Perdido', proxima_accion: '', fecha_proxima: null, motivo_perdida: 'Presupuesto' }))
  assert.equal(lead.id, 'CLI-9101')
  assert.equal(lead.revision, '3')
  assert.equal(lead.responsable, '')
  assert.equal(lead.motivoPerdida, 'Presupuesto')
  assert.equal(lead.ingresoExacto, '2026-12-20T15:00:00.000Z')
})

test('la ruta del panel usa Supabase con el interruptor encendido', async t => {
  const env = { ADMIN_EMAILS: 'panel@example.invalid', ADMIN_MFA: '' }
  const originales = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]))
  Object.assign(process.env, env)
  t.mock.method(console, 'error', () => {})
  t.after(() => {
    session.user = null
    delete db.tables.cml_interruptores
    for (const [k, v] of Object.entries(originales)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  })
  db.reset()
  db.tables.cml_interruptores = [{ clave: 'cml_supabase', activo: true, cambiado_en: '2026-12-21T12:00:00Z' }]
  db.tables.lead_responsables = [{ nombre: 'Lucho', activo: true, orden: 1 }, { nombre: 'Juan', activo: true, orden: 2 }, { nombre: 'Antes', activo: false, orden: 3 }]
  db.tables.leads = [fila()]
  db.tables.lead_actividades = [{ id: 'ACT-00000000-0000-4000-8000-0000000000aa', lead_id: fila().id, fecha_hora: '2026-12-20T16:00:00Z', canal: 'WhatsApp', operador: 'Lucho', resultado: 'Enviado', nota: '' }]
  let rechazarCon: string | null = null
  const llamada = (fn: string) => (args: Record<string, unknown>) => {
    if (rechazarCon) return { data: null, error: { message: rechazarCon } }
    const lead = db.tables.leads[0]
    if (fn === 'cml_registrar_contacto') Object.assign(lead, { proxima_accion: args.p_proxima_accion, fecha_proxima: args.p_fecha_proxima, estado: 'Contactado', revision: Number(lead.revision) + 1 })
    if (fn === 'cml_actualizar_seguimiento') Object.assign(lead, { estado: args.p_estado, motivo_perdida: args.p_motivo_perdida, proxima_accion: args.p_proxima_accion, fecha_proxima: args.p_fecha_proxima, revision: Number(lead.revision) + 1 })
    if (fn === 'cml_convertir') Object.assign(lead, { estado: 'Cliente', fecha_conversion: '2026-12-21', revision: Number(lead.revision) + 1 })
    return { data: Number(lead.revision), error: null }
  }
  for (const fn of ['cml_registrar_contacto', 'cml_actualizar_seguimiento', 'cml_convertir']) db.rpcs[fn] = llamada(fn)
  const req = (input?: object, idLead?: string) => new Request(`https://panel.example.invalid/api/admin/cml${idLead ? `?idLead=${idLead}` : ''}`, input ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : undefined)

  assert.equal((await GET(req())).status, 401)
  session.user = { id: 'administrador-ficticio', email: env.ADMIN_EMAILS }

  const bandeja = (await (await GET(req())).json()).data
  assert.deepEqual(bandeja.opciones.responsables, ['Lucho', 'Juan'], 'solo responsables activos, en orden')
  assert.equal(bandeja.leads[0].whatsapp, 'https://wa.me/13055550142')
  const ficha = (await (await GET(req(undefined, 'CLI-9101'))).json()).data
  assert.equal(ficha.historial.length, 1)
  assert.equal((await GET(req(undefined, 'CLI-0000'))).status, 502)

  const contacto = { operacion: 'contacto', id: 'CLI-9101', operador: 'Lucho', canal: 'WhatsApp', resultado: 'Enviado', nota: '' }
  assert.equal((await POST(req(contacto))).status, 400, 'sin siguiente paso no se registra')
  assert.equal(db.rpcLlamadas.length, 0)
  const guardado = await POST(req({ ...contacto, proximaAccion: 'Enviar precios', fechaProxima: '2099-02-01' }))
  assert.equal(guardado.status, 200)
  const args = db.rpcLlamadas.at(-1)!.args
  assert.equal(db.rpcLlamadas.at(-1)!.fn, 'cml_registrar_contacto')
  assert.match(String(args.p_id_actividad), /^ACT-[0-9a-f-]{36}$/)
  assert.deepEqual([args.p_proxima_accion, args.p_fecha_proxima], ['Enviar precios', '2099-02-01'])
  assert.equal((await guardado.json()).data.lead.estado, 'Contactado')

  // Un rechazo de la base con mensaje conocido llega tal cual al panel.
  rechazarCon = 'La fecha del siguiente paso no puede ser anterior a hoy'
  const rechazo = await POST(req({ ...contacto, proximaAccion: 'Enviar precios', fechaProxima: '2099-02-01' }))
  assert.equal(rechazo.status, 409)
  assert.equal((await rechazo.json()).error, 'La fecha del siguiente paso no puede ser anterior a hoy.')
  // Uno desconocido no expone detalles internos.
  rechazarCon = 'detalle interno de la base'
  const generico = await POST(req({ ...contacto, proximaAccion: 'Enviar precios', fechaProxima: '2099-02-01' }))
  assert.equal(generico.status, 503)
  assert.equal(JSON.stringify(await generico.json()).includes('detalle interno'), false)
  rechazarCon = null

  const revision = db.tables.leads[0].revision
  const seguimiento = { operacion: 'seguimiento', id: 'CLI-9101', revision: String(revision), estado: 'Perdido', accion: '', fecha: '' }
  assert.equal((await POST(req(seguimiento))).status, 400, 'Perdido exige motivo')
  assert.equal((await POST(req({ ...seguimiento, revision: '1', motivo: 'Presupuesto' }))).status, 409, 'revisión vieja')
  const desde = db.rpcLlamadas.length
  const perdido = await POST(req({ ...seguimiento, motivo: 'Presupuesto' }))
  assert.equal(perdido.status, 200)
  assert.equal(db.rpcLlamadas.length, desde + 1)
  assert.deepEqual([db.rpcLlamadas.at(-1)!.args.p_estado, db.rpcLlamadas.at(-1)!.args.p_motivo_perdida, db.rpcLlamadas.at(-1)!.args.p_actor], ['Perdido', 'Presupuesto', env.ADMIN_EMAILS])
  assert.equal((await perdido.json()).data.lead.motivoPerdida, 'Presupuesto')

  assert.equal((await POST(req({ operacion: 'conversion', id: 'CLI-9101', confirmarPago: true }))).status, 200)
  assert.equal(db.tables.leads[0].estado, 'Cliente')
})
