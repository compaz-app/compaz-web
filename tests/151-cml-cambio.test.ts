/* eslint-disable */
// CML · Familias: piezas del cambio a Supabase (interruptor, copia desde la hoja, CMC sin familias con lead, resumen diario).
// Datos ficticios. Las reglas de la base (disparadores, idempotencia, permisos) se prueban en tests/sql/cml_leads.sql.
import { db, session, net, cron, tgPara, limpiar } from './harness'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'crypto'
import { ACCION_IMPORTADA_SIN_FECHA, MOTIVO_IMPORTADO, diaHoja, idActividadHoja, planImportacion, telefonoHoja } from '@/lib/cml-importar'
import { paginaPostulacionesCmc } from '@/lib/cmc'
import { cuentasCml, textoResumenCml } from '@/lib/cml-resumen'
import { POST as importar } from '@/app/api/admin/cml/importar/route'
import { POST as cronResumen } from '@/app/api/cron/cml-resumen/route'

const HOY = '2026-12-21'
const leadHoja = (o: Record<string, string> = {}) => ({
  id: 'CLI-0001', fechaEntrada: '2026-11-01', nombre: 'Familia ficticia', whatsapp: '+1 (305) 555-0142', ubicacion: 'Ciudad de prueba',
  estado: 'Contactado', responsable: 'Lucho', ultimoContacto: '2026-11-03', proximaAccion: 'Llamar', fechaProxima: '2026-12-01',
  campana: 'campana-ficticia', calificacion: 'Familia válida', email: 'Familia@Example.invalid', pais: 'Estados Unidos', beneficiario: 'Madre',
  parentesco: 'Madre', necesidad: 'Compañía', origen: 'meta', medio: 'paid_social', observaciones: '', fechaConversion: '', ...o,
})
const opciones = { hoy: HOY, responsables: ['Lucho', 'Juan'] }

test('teléfonos y fechas de la hoja: nada se adivina', () => {
  assert.deepEqual(telefonoHoja('+1 (305) 555-0142'), { e164: '+13055550142', dudoso: false })
  assert.deepEqual(telefonoHoja('+034 612 345 678'), { e164: '+34612345678', dudoso: false }, 'un 0 de más tras el + se quita')
  assert.deepEqual(telefonoHoja('0058 412 555 0101'), { e164: '+584125550101', dudoso: false })
  assert.deepEqual(telefonoHoja('0412-555-0101'), { e164: '+584125550101', dudoso: false }, 'móvil venezolano local')
  assert.deepEqual(telefonoHoja('13055550142'), { e164: '+13055550142', dudoso: false })
  assert.deepEqual(telefonoHoja('3055550142'), { e164: '', dudoso: true }, '10 cifras sin código: puede ser de EE. UU. o de Venezuela')
  assert.deepEqual(telefonoHoja(''), { e164: '', dudoso: false })
  assert.deepEqual(telefonoHoja('305 555 0142', 'estados unidos'), { e164: '+13055550142', dudoso: false }, 'con país declarado sí')
  assert.equal(diaHoja('2026-11-05T04:00:00.000Z'), '2026-11-05')
  assert.equal(diaHoja('5/11/2026'), '2026-11-05')
  assert.equal(diaHoja('31/02/2026'), '')
  const id = idActividadHoja('CLI-0001', { idActividad: 'demo', fechaHora: '2026-11-02T14:00:00Z', canal: 'WhatsApp', nota: '' })
  assert.match(id, /^ACT-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.equal(id, idActividadHoja('CLI-0001', { idActividad: 'demo', fechaHora: '2026-11-02T14:00:00Z', canal: 'WhatsApp', nota: '' }), 'mismo id en cada pasada')
  const valido = 'ACT-00000000-0000-4000-8000-000000000001'
  assert.equal(idActividadHoja('CLI-0001', { idActividad: valido }), valido)
})

test('plan de copia: cada lead cumple las reglas del CML nuevo y lo corregido queda avisado', () => {
  const plan = planImportacion([
    { lead: leadHoja(), historial: [
      { idActividad: 'demo-1', fechaHora: '2026-11-02T14:00:00Z', canal: 'WhatsApp', operador: 'Lucho', resultado: 'Enviado', nota: 'Hola' },
      { idActividad: 'demo-2', fechaHora: '2026-11-03T14:00:00Z', canal: 'Telegram', operador: 'Ana', resultado: 'Otro resultado', nota: '' },
      { idActividad: 'demo-3', fechaHora: 'ayer', canal: 'WhatsApp', operador: 'Lucho', resultado: 'Enviado', nota: '' },
    ] },
    { lead: leadHoja({ id: 'CLI-0002', estado: '', proximaAccion: '', fechaProxima: '', calificacion: '', responsable: '', whatsapp: '3055550142', pais: '' }), historial: [] },
    { lead: leadHoja({ id: 'CLI-0003', estado: 'Perdido', proximaAccion: 'Perdido: Presupuesto', fechaProxima: '' }), historial: [] },
    { lead: leadHoja({ id: 'CLI-0004', estado: 'Perdido', proximaAccion: '', fechaProxima: '' }), historial: [] },
    { lead: leadHoja({ id: 'CLI-0007', estado: 'Perdido', proximaAccion: 'No puede pagarlo ahora', fechaProxima: '2026-09-11' }), historial: [] },
    { lead: leadHoja({ id: 'CLI-0005', estado: 'Cliente', fechaConversion: '' }), historial: [] },
    { lead: leadHoja({ id: 'CLI-0006', responsable: '' }), historial: [] },
    { lead: leadHoja({ id: 'CLI-0001' }), historial: [] },
    { lead: leadHoja({ id: 'fila-suelta' }), historial: [] },
  ], opciones)

  const por = (c: string) => plan.leads.find(l => l.codigo === c)!
  assert.deepEqual(plan.leads.map(l => l.codigo), ['CLI-0001', 'CLI-0002', 'CLI-0003', 'CLI-0004', 'CLI-0007', 'CLI-0005'])
  assert.deepEqual([por('CLI-0001').telefono_e164, por('CLI-0001').email, por('CLI-0001').fecha_proxima], ['+13055550142', 'familia@example.invalid', '2026-12-01'], 'un paso vencido se copia tal cual: aparece como vencido')
  assert.deepEqual([por('CLI-0002').estado, por('CLI-0002').proxima_accion, por('CLI-0002').fecha_proxima, por('CLI-0002').telefono_e164, por('CLI-0002').telefono_declarado],
    ['Nuevo', ACCION_IMPORTADA_SIN_FECHA, HOY, '', '3055550142'])
  assert.deepEqual([por('CLI-0003').motivo_perdida, por('CLI-0003').proxima_accion, por('CLI-0003').fecha_proxima], ['Presupuesto', '', ''])
  assert.equal(por('CLI-0004').motivo_perdida, MOTIVO_IMPORTADO)
  assert.deepEqual([por('CLI-0007').motivo_perdida, por('CLI-0007').fecha_proxima], ['No puede pagarlo ahora', ''], 'un cierre a mano conserva su explicación como motivo')
  assert.equal(por('CLI-0005').fecha_conversion, HOY)
  assert.deepEqual(plan.bloqueados.map(b => b.codigo), ['CLI-0006'], 'familia válida abierta sin responsable espera una decisión')
  assert.ok(plan.avisos.some(a => a.codigo === 'CLI-0001' && /repetido/.test(a.aviso)))
  assert.ok(plan.avisos.some(a => a.codigo === 'fila-suelta'))
  assert.ok(plan.avisos.some(a => a.codigo === 'CLI-0002' && /Teléfono/.test(a.aviso)))
  assert.equal(JSON.stringify(plan.avisos).includes('Familia ficticia'), false, 'los avisos no llevan datos de la familia')

  assert.equal(plan.actividades.length, 2, 'la actividad sin fecha legible no se copia (y se avisa)')
  const [a1, a2] = plan.actividades
  assert.deepEqual([a1.canal, a1.operador, a1.resultado, a1.nota], ['WhatsApp', 'Lucho', 'Enviado', 'Hola'])
  assert.deepEqual([a2.canal, a2.operador, a2.resultado], ['Otro', 'Lucho', 'Otro'])
  assert.match(a2.nota, /Canal en la hoja: Telegram/)
  assert.match(a2.nota, /Registrado en la hoja por: Ana/)

  const conDefecto = planImportacion([{ lead: leadHoja({ id: 'CLI-0006', responsable: '' }), historial: [] }], { ...opciones, responsablePorDefecto: 'Juan' })
  assert.equal(conDefecto.bloqueados.length, 0)
  assert.equal(conDefecto.leads[0].responsable, 'Juan')
})

test('copia desde el panel: ensayo por defecto, bloqueados sin escribir, ejecución repetible', async t => {
  limpiar()
  const env = { CML_PUENTE_URL: 'https://script.google.com/macros/s/puente-ficticio/exec', CML_PUENTE_TOKEN: 'token-ficticio', ADMIN_EMAILS: 'panel@example.invalid', ADMIN_MFA: '' }
  const originales = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]))
  Object.assign(process.env, env)
  const fetchHarness = globalThis.fetch
  t.mock.method(console, 'error', () => {})
  t.after(() => {
    globalThis.fetch = fetchHarness
    session.user = null
    for (const [k, v] of Object.entries(originales)) { if (v === undefined) delete process.env[k]; else process.env[k] = v }
  })
  const fichas: Record<string, any> = {
    'CLI-0001': { lead: leadHoja(), historial: [{ idActividad: 'demo-1', fechaHora: '2026-11-02T14:00:00Z', canal: 'WhatsApp', operador: 'Lucho', resultado: 'Enviado', nota: '' }] },
    'CLI-0002': { lead: leadHoja({ id: 'CLI-0002', responsable: '' }), historial: [] },
  }
  const acciones: string[] = []
  globalThis.fetch = (async (url: any, init: any) => {
    if (String(url) !== env.CML_PUENTE_URL) return fetchHarness(url, init)
    const { accion, datos } = JSON.parse(String(init?.body))
    acciones.push(accion)
    if (accion === 'listar') return Response.json({ ok: true, data: Object.values(fichas).map(f => f.lead) })
    if (accion === 'ficha') return Response.json({ ok: true, data: fichas[datos.idLead] })
    return Response.json({ ok: false, error: 'acción no esperada' })
  }) as any
  const copiados = new Set<string>()
  db.rpcs.cml_importar_lead = ({ p }: any) => { const r = copiados.has(p.codigo) ? 'existente' : 'importado'; copiados.add(p.codigo); return { data: r, error: null } }
  db.rpcs.cml_importar_actividad = ({ p_id }: any) => { const r = copiados.has(p_id) ? 'existente' : 'importado'; copiados.add(p_id); return { data: r, error: null } }
  const pedir = (cuerpo: object) => importar(new Request('https://panel.example.invalid/api/admin/cml/importar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) }))

  assert.equal((await pedir({})).status, 401)
  session.user = { id: 'administrador-ficticio', email: env.ADMIN_EMAILS }
  const sinMigracion = await pedir({})
  assert.equal(sinMigracion.status, 409, 'sin la migración aplicada no lee ni escribe')
  assert.equal(acciones.length, 0)

  db.tables.lead_responsables = [{ nombre: 'Lucho', activo: true, orden: 1 }, { nombre: 'Juan', activo: true, orden: 2 }]
  const ensayo = (await (await pedir({})).json()).data
  assert.equal(ensayo.ejecutado, false)
  assert.equal(ensayo.plan.leads, 1)
  assert.deepEqual(ensayo.plan.bloqueados.map((b: any) => b.codigo), ['CLI-0002'])
  assert.equal(db.rpcLlamadas.length, 0, 'el ensayo no escribe')
  assert.equal((await pedir({ ejecutar: true })).status, 409, 'con bloqueados no se escribe nada')
  assert.equal(db.rpcLlamadas.length, 0)

  const hecho = (await (await pedir({ ejecutar: true, responsablePorDefecto: 'Juan' })).json()).data
  assert.deepEqual([hecho.ejecutado, hecho.leads, hecho.actividades], [true, { importados: 2, existentes: 0 }, { importadas: 1, existentes: 0 }])
  assert.equal(db.rpcLlamadas.find(l => l.fn === 'cml_importar_lead' && l.args.p.codigo === 'CLI-0002')!.args.p.responsable, 'Juan')
  const otraVez = (await (await pedir({ ejecutar: true, responsablePorDefecto: 'Juan' })).json()).data
  assert.deepEqual([otraVez.leads, otraVez.actividades], [{ importados: 0, existentes: 2 }, { importadas: 0, existentes: 1 }], 'repetible: lo copiado no se toca')
})

test('CMC: con el interruptor encendido no copia a la hoja las familias que ya tienen lead; apagado, sí', async () => {
  limpiar()
  const fila = (o: Record<string, any>) => db.seed('postulaciones', {
    id: randomUUID(), tipo: 'familia', clasificacion: 'pendiente', nombre_declarado: 'Familia', telefono_declarado: '+13055550142',
    email_declarado: 'f@example.invalid', ubicacion_declarada: 'Ciudad', recibida_en: '2026-12-21T12:00:00.000Z', ...o,
  })
  const conLead = fila({ recibida_en: '2026-12-21T12:00:00.000Z' })
  const sinLead = fila({ recibida_en: '2026-12-21T12:01:00.000Z' })
  const compita = fila({ tipo: 'compita', recibida_en: '2026-12-21T12:02:00.000Z' })
  const ids = async () => (await paginaPostulacionesCmc('2026-12-01T00:00:00.000Z')).records.map(r => r.id)

  assert.deepEqual(await ids(), [`SB-${conLead.id}`, `SB-${sinLead.id}`, `SB-${compita.id}`], 'sin la migración, todo como hoy')
  db.tables.leads = [{ id: randomUUID(), postulacion_id: conLead.id }]
  db.tables.cml_interruptores = [{ clave: 'cml_supabase', activo: false, cambiado_en: '2026-12-21T00:00:00Z' }]
  assert.equal((await ids()).length, 3, 'apagado: todo como hoy')
  db.tables.cml_interruptores[0].activo = true
  assert.deepEqual(await ids(), [`SB-${sinLead.id}`, `SB-${compita.id}`], 'encendido: la familia con lead no va a la hoja; la que no tiene lead, sí')
  db.tables.cml_interruptores[0].activo = false
  assert.equal((await ids()).length, 3, 'volver atrás: la familia vuelve a servirse y el CMC la crea en la hoja')
})

test('resumen diario: cuentas, texto sin datos de la familia, apagado por defecto y una vez al día', async t => {
  const lead = (o: Record<string, any>) => ({ id: 'CLI-0001', nombre: 'Familia ficticia', ubicacion: '', campana: '', origen: '', medio: '', whatsapp: null, estado: 'Contactado',
    calificacion: 'Familia válida', responsable: 'Lucho', ingreso: '2026-12-01', conversion: '', ultimoContacto: '', accion: 'Llamar', fecha: HOY, revision: '1', ...o })
  const c = cuentasCml([
    lead({ id: 'CLI-0001', fecha: '2026-12-20' }), lead({ id: 'CLI-0002' }), lead({ id: 'CLI-0003', estado: 'Nuevo', calificacion: '', responsable: '', fecha: '2026-12-30' }),
    lead({ id: 'CLI-0004', responsable: '', fecha: '2026-12-30' }), lead({ id: 'CLI-0005', estado: 'Cliente', fecha: '' }),
  ] as any, HOY)
  assert.deepEqual([c.abiertos, c.vencidos, c.hoy, c.nuevos, c.porCalificar, c.sinResponsable],
    [4, ['CLI-0001 (Lucho)'], ['CLI-0002 (Lucho)'], ['CLI-0003'], ['CLI-0003'], ['CLI-0004']])
  const texto = textoResumenCml(c, 2, 'supabase')
  assert.match(texto, /Vencidos: 1/)
  assert.match(texto, /2 inscripciones de familia de la web sin lead/)
  assert.equal(texto.includes('Familia ficticia'), false)

  limpiar()
  const original = process.env.CML_RESUMEN_DIARIO
  t.after(() => { if (original === undefined) delete process.env.CML_RESUMEN_DIARIO; else process.env.CML_RESUMEN_DIARIO = original })
  delete process.env.CML_RESUMEN_DIARIO
  assert.equal((await cronResumen(cron('cml-resumen', null))).status, 401)
  const apagado = await (await cronResumen(cron('cml-resumen'))).json()
  assert.deepEqual([apagado.enviado, apagado.motivo], [false, 'apagado'])
  assert.ok(db.rows('telegram_estados').some((r: any) => r.chat_id === 'cron:cml-resumen'), 'late aunque esté apagado')

  process.env.CML_RESUMEN_DIARIO = 'activo'
  db.tables.cml_interruptores = [{ clave: 'cml_supabase', activo: true, cambiado_en: '2026-12-21T00:00:00Z' }]
  db.tables.lead_responsables = [{ nombre: 'Lucho', activo: true, orden: 1 }]
  db.tables.leads = [{ id: randomUUID(), codigo: 'CLI-1000', nombre: 'Familia ficticia', telefono_e164: null, ubicacion: '', origen: '', medio: '', campana: '', estado: 'Nuevo', calificacion: '',
    responsable: null, proxima_accion: 'Primer contacto', fecha_proxima: '2000-01-01', motivo_perdida: null, ultimo_contacto: null, fecha_conversion: null, ingreso_en: '2026-12-21T12:00:00Z', revision: 1, persona_id: null, postulacion_id: null }]
  net.reset()
  const enviado = await (await cronResumen(cron('cml-resumen'))).json()
  assert.equal(enviado.enviado, true)
  const mensajes = tgPara(process.env.TELEGRAM_ADMIN_CHAT_ID!)
  assert.equal(mensajes.length, 1)
  assert.match(mensajes[0].text, /Vencidos: 1/)
  const segundo = await (await cronResumen(cron('cml-resumen'))).json()
  assert.deepEqual([segundo.enviado, segundo.motivo], [false, 'ya_enviado'])
})
