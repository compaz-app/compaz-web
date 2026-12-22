import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { POST, GET } from '@/app/api/admin/cml/route'
import { citaParaOperador, fueraDeHorario, instanteDesdeLocal, momentoCita, ordenarMisFamilias, partesEnZona, sinResponsable, zonaFamilia } from '@/lib/cml-agenda'
import { validarEventoCml } from '@/lib/cml-eventos'
import { etiquetaZona, normalizarTelefono, zonaPorTelefono } from '@/lib/zona-telefono'
import type { LeadCml } from '@/lib/cml-tipos'
import { session } from './fake-supabase-server'

const NY = 'America/New_York', SCL = 'America/Santiago'
const base: LeadCml = { id: 'CLI-9500', nombre: 'Familia ficticia', ubicacion: 'Ciudad ficticia', campana: '', origen: '', medio: '', whatsapp: null, estado: 'Interesado', calificacion: '',
  responsable: 'Lucho', ingreso: '2026-12-20', conversion: '', ultimoContacto: '', accion: '', fecha: '', revision: '[]' }

test('zona por teléfono: formatos reales de la hoja', () => {
  assert.equal(normalizarTelefono('7864292362'), '17864292362')
  assert.equal(normalizarTelefono('+034603297138'), '34603297138')
  assert.equal(normalizarTelefono('12393757892'), '12393757892')
  assert.deepEqual(zonaPorTelefono('8327250523'), { zona: 'America/Chicago', segura: false })
  assert.deepEqual(zonaPorTelefono('+1 213 000 0000'), { zona: 'America/Los_Angeles', segura: false })
  assert.deepEqual(zonaPorTelefono('+34607000000'), { zona: 'Europe/Madrid', segura: true })
  assert.deepEqual(zonaPorTelefono('+351910000000'), { zona: 'Europe/Lisbon', segura: true })
  assert.equal(zonaPorTelefono('+584141303075'), null) // Venezuela: no es mercado de familias
  assert.equal(zonaPorTelefono('+18005550100'), null) // número gratuito: sin zona
  assert.equal(etiquetaZona('America/Chicago'), 'Centro EE. UU.')
  assert.equal(etiquetaZona('Europe/Madrid'), 'España')
})

test('la zona corregida a mano manda sobre la del teléfono', () => {
  assert.equal(zonaFamilia({ telefono: '8327250523', zonaManual: 'America/Denver' }).zona, 'America/Denver')
  assert.equal(zonaFamilia({ telefono: '8327250523' }).zona, 'America/Chicago')
  assert.deepEqual(zonaFamilia({ telefono: '+58412' }), { zona: NY, deducida: true, revisar: true })
})

test('la cita se agenda en la hora de la familia y cada operador la ve en la suya', () => {
  // Juan (Santiago) agenda las 10:00 de Houston del 22-dic-2026 → 16:00 UTC → 13:00 en Santiago, 11:00 en Nueva York.
  const ms = instanteDesdeLocal('2026-12-22', '10:00', 'America/Chicago')
  assert.equal(new Date(ms).toISOString(), '2026-12-22T16:00:00.000Z')
  const lead = { ...base, telefono: '8327250523', proximoUtc: new Date(ms).toISOString(), tipoProximo: 'Llamar' }
  assert.deepEqual(citaParaOperador(lead, SCL), { tipo: 'Llamar', dia: '2026-12-22', hora: '13:00', diaFamilia: '2026-12-22', horaFamilia: '10:00', ms })
  assert.equal(citaParaOperador(lead, NY)?.hora, '11:00')
  // Cerca de medianoche: la misma cita es «hoy» para Nueva York y «mañana» para Santiago.
  const tarde = { ...lead, proximoUtc: '2026-12-23T04:30:00.000Z' }
  assert.equal(momentoCita(tarde, '2026-12-22', NY), 'hoy')
  assert.equal(momentoCita(tarde, '2026-12-22', SCL), 'proxima')
})

test('los cambios de hora se respetan (Madrid y Nueva York en marzo)', () => {
  // EE. UU. adelanta el 8-mar-2026 y Europa el 29-mar: entre esas fechas la diferencia es 5 h, antes y después 6 h.
  const antes = instanteDesdeLocal('2026-03-02', '18:00', 'Europe/Madrid')
  const entre = instanteDesdeLocal('2026-03-16', '18:00', 'Europe/Madrid')
  const despues = instanteDesdeLocal('2026-04-06', '18:00', 'Europe/Madrid')
  assert.equal(partesEnZona(antes, NY).hora, '12:00')
  assert.equal(partesEnZona(entre, NY).hora, '13:00')
  assert.equal(partesEnZona(despues, NY).hora, '12:00')
})

test('fuera de horario, nuevos y vencidos, y orden de la lista', () => {
  assert.equal(fueraDeHorario('07:30'), true)
  assert.equal(fueraDeHorario('21:00'), true)
  assert.equal(fueraDeHorario('20:59'), false)
  const ahora = Date.parse('2026-12-22T15:00:00Z')
  assert.equal(sinResponsable({ ...base, responsable: '', ingreso: '2026-12-22' }, ahora, '2026-12-22'), 'nuevo')
  assert.equal(sinResponsable({ ...base, responsable: '', ingreso: '2026-12-21' }, ahora, '2026-12-22'), 'vencido')
  assert.equal(sinResponsable({ ...base, responsable: '', ingresoExacto: '2026-12-21T20:00:00Z' }, ahora, '2026-12-22'), 'nuevo')
  assert.equal(sinResponsable({ ...base, responsable: '', estado: 'Perdido' }, ahora, '2026-12-22'), null)
  // Pruebas, duplicados, aspirantes a Compita y no calificados no cuentan en Nuevos ni Vencidos (22-dic-2026).
  for (const calificacion of ['Prueba', 'Duplicado', 'Aspirante Compita', 'No calificado']) {
    assert.equal(sinResponsable({ ...base, responsable: '', ingreso: '2026-12-21', calificacion }, ahora, '2026-12-22'), null, calificacion)
  }
  assert.equal(sinResponsable({ ...base, responsable: '', ingreso: '2026-12-21', calificacion: 'Familia válida' }, ahora, '2026-12-22'), 'vencido')
  const sinCita = { ...base, id: 'A', nombre: 'A' }
  const atrasada = { ...base, id: 'B', nombre: 'B', fecha: '2026-12-01' } // cita antigua: solo fecha
  const hoyTarde = { ...base, id: 'C', nombre: 'C', proximoUtc: '2026-12-22T22:00:00.000Z' }
  const hoyTemprano = { ...base, id: 'D', nombre: 'D', proximoUtc: '2026-12-22T15:00:00.000Z' }
  const futura = { ...base, id: 'E', nombre: 'E', proximoUtc: '2026-12-28T15:00:00.000Z' }
  assert.deepEqual(ordenarMisFamilias([futura, hoyTarde, atrasada, sinCita, hoyTemprano], '2026-12-22', NY).map(l => l.id), ['A', 'B', 'D', 'C', 'E'])
})

test('validación de eventos antes de llamar al puente', () => {
  assert.equal(validarEventoCml({ tipo: 'contacto', operador: 'Lucho', canal: 'Llamada' }).ok, false)
  assert.deepEqual(validarEventoCml({ tipo: 'contacto', operador: 'Lucho', canal: 'WhatsApp', respondio: true, nota: '  Quiere precio ' }),
    { ok: true, datos: { tipo: 'contacto', operador: 'Lucho', canal: 'WhatsApp', respondio: true, nota: 'Quiere precio' } })
  assert.equal(validarEventoCml({ tipo: 'nota', operador: 'Lucho', nota: '   ' }).ok, false)
  assert.equal(validarEventoCml({ tipo: 'agenda', operador: 'Juan', agenda: { tipo: 'Llamar', instanteUtc: '2026-12-28T16:00:00Z', zona: 'Marte/Base' } }).ok, false)
  assert.equal(validarEventoCml({ tipo: 'cierre', operador: 'Juan', resultado: 'Cliente' }).ok, false)
  assert.equal(validarEventoCml({ tipo: 'reapertura', operador: 'Juan', estado: 'Cliente' }).ok, false)
  assert.equal(validarEventoCml({ tipo: 'contacto', operador: '', canal: 'Llamada', respondio: true }).ok, false)
})

test('la ruta manda los eventos v3 al puente, con su idActividad, y respeta los errores del puente', async t => {
  const env = { CML_PUENTE_URL: 'https://script.google.com/macros/s/puente-ficticio/exec', CML_PUENTE_TOKEN: 'token-ficticio', ADMIN_EMAILS: 'panel@example.invalid', ADMIN_MFA: '' }
  const originales = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]))
  Object.assign(process.env, env)
  const fetchOriginal = globalThis.fetch
  t.mock.method(console, 'error', () => {})
  t.after(() => { globalThis.fetch = fetchOriginal; session.user = null; for (const [k, v] of Object.entries(originales)) { if (v === undefined) delete process.env[k]; else process.env[k] = v } })
  session.user = { id: 'administrador-ficticio', email: env.ADMIN_EMAILS }
  const id = 'CLI-9501'
  const lead = { id, fechaEntrada: '2026-12-21', nombre: 'Familia ficticia', whatsapp: '8327250523', ubicacion: 'Ciudad ficticia', estado: 'Nuevo', responsable: '', ultimoContacto: '', proximaAccion: '', fechaProxima: '', campana: '', calificacion: '', proximoUtc: '', tipoProximo: '', zonaFamilia: '', zonaManual: '' }
  const llamadas: { accion: string; datos: Record<string, unknown> }[] = []
  let errorPuente = ''
  let conEventos = true
  globalThis.fetch = async (_url, init) => {
    const { accion, datos } = JSON.parse(String(init?.body))
    llamadas.push({ accion, datos })
    if (accion === 'registrarEvento' && errorPuente) return Response.json({ ok: false, error: errorPuente })
    const data: Record<string, unknown> = {
      opciones: { responsables: ['Juan', 'Lucho'], estados: ['Nuevo'], calificaciones: [], canales: ['Llamada'], resultados: ['Respondió'], ...(conEventos ? { eventos: true, version: 3 } : {}) },
      listar: [lead], ficha: { lead: { ...lead, email: 'familia@example.invalid', observaciones: 'Antes del CML' }, historial: [] },
      registrarEvento: { idLead: id, idActividad: datos.idActividad },
    }
    return Response.json({ ok: true, data: data[accion] })
  }
  const req = (cuerpo: object) => new Request('https://panel.example.invalid/api/admin/cml', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
  const idActividad = 'ACT-0b9c1a52-4b7e-4a7d-9c1e-2f3a4b5c6d7e'

  const listado = await (await GET(new Request('https://panel.example.invalid/api/admin/cml'))).json()
  assert.equal(listado.data.eventos, true)
  assert.equal(listado.data.leads[0].whatsapp, 'https://wa.me/18327250523') // número sin prefijo normalizado

  const r = await POST(req({ operacion: 'evento', id, idActividad, evento: { tipo: 'contacto', operador: 'Lucho', canal: 'Llamada', respondio: false, nota: 'No contestó' } }))
  assert.equal(r.status, 200)
  assert.deepEqual(llamadas.find(c => c.accion === 'registrarEvento')?.datos, { idLead: id, idActividad, tipo: 'contacto', operador: 'Lucho', canal: 'Llamada', respondio: false, nota: 'No contestó' })
  assert.equal((await r.json()).data.lead.observacionesHoja, 'Antes del CML')

  assert.equal((await POST(req({ operacion: 'evento', id, evento: { tipo: 'nota', operador: 'Lucho', nota: 'x' } }))).status, 400, 'sin idActividad')
  assert.equal((await POST(req({ operacion: 'evento', id, idActividad, evento: { tipo: 'nota', operador: 'Pedro', nota: 'x' } }))).status, 400, 'operador fuera de la lista')

  errorPuente = 'Ya tiene responsable'
  const choque = await POST(req({ operacion: 'evento', id, idActividad, evento: { tipo: 'asignacion', operador: 'Juan', responsable: 'Juan', esperado: '' } }))
  assert.equal(choque.status, 409)
  assert.match((await choque.json()).error, /Ya tiene responsable/)
  errorPuente = ''

  // «Contrató» sin invitación: solo cierre Cliente con pago confirmado.
  const desde = llamadas.length
  const contrato = await POST(req({ operacion: 'contrato', id, idActividad, invitar: false, evento: { operador: 'Lucho', confirmarPago: true } }))
  assert.equal(contrato.status, 200)
  assert.deepEqual(llamadas.slice(desde).find(c => c.accion === 'registrarEvento')?.datos, { idLead: id, idActividad, tipo: 'cierre', operador: 'Lucho', resultado: 'Cliente', confirmarPago: true })
  assert.equal((await contrato.json()).data.invitacion, 'omitida')
  assert.equal((await POST(req({ operacion: 'contrato', id, idActividad, invitar: true, email: 'no-es-correo', evento: { operador: 'Lucho', confirmarPago: true } }))).status, 400)
  assert.equal((await POST(req({ operacion: 'contrato', id, idActividad, invitar: false, evento: { operador: 'Lucho', confirmarPago: false } }))).status, 400)

  conEventos = false
  assert.equal((await (await GET(new Request('https://panel.example.invalid/api/admin/cml'))).json()).data.eventos, false)
})

test('CML: abrir una ficha no navega (sin router.replace; el panel remonta la sección con cada cambio de dirección)', () => {
  const codigo = readFileSync('components/panel/cml/BandejaFamilias.tsx', 'utf8').replace(/^\s*\/\/.*$/gm, '') // sin comentarios
  assert.doesNotMatch(codigo, /useRouter|router\.(replace|push)/)
  assert.match(codigo, /history\.replaceState/)
  assert.match(codigo, /useState<string \| null>\(\(\) => params\.get\('cml_id'\)/)
})
