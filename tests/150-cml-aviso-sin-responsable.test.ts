/* eslint-disable */
// Aviso de familias del CML sin responsable: apagado sin CML_ALERTA_DESDE, avisa una sola vez por lead, ignora el histórico,
// lo cerrado y lo descartado, y deja tarea en la bandeja del panel además del Telegram del dueño.
import { db, limpiar, cron, net, tgPara } from './harness'
import { beforeEach, afterEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { familiasSinResponsable, textoAvisoCml } from '@/lib/cml-alerta'
import { POST as cmlCron } from '@/app/api/cron/cml-sin-responsable/route'
import type { LeadCml } from '@/lib/cml-tipos'

const lead = (o: Partial<LeadCml>): LeadCml => ({
  id: 'CLI-9201', nombre: 'Familia ficticia', ubicacion: '', campana: 'campana-ficticia', origen: '', medio: '', whatsapp: null,
  estado: 'Nuevo', calificacion: '', responsable: '', ingreso: '2026-12-22', conversion: '', ultimoContacto: '', accion: '', fecha: '', revision: '', ...o,
})

describe('familiasSinResponsable (regla pura)', () => {
  test('solo familias abiertas, sin responsable, sin descartar y desde la fecha de encendido', () => {
    const leads = [
      lead({ id: 'CLI-9201' }),                                         // sí: nueva, por calificar
      lead({ id: 'CLI-9202', calificacion: 'Familia válida' }),          // sí: válida sin responsable
      lead({ id: 'CLI-9203', responsable: 'Juan' }),                     // no: ya tiene responsable
      lead({ id: 'CLI-9204', estado: 'Perdido' }),                       // no: cerrada
      lead({ id: 'CLI-9205', calificacion: 'Aspirante Compita' }),       // no: no es familia
      lead({ id: 'CLI-9206', calificacion: 'Prueba' }),                  // no: prueba
      lead({ id: 'CLI-9207', ingreso: '2026-09-01' }),                   // no: histórico
      lead({ id: 'CLI-9208', ingreso: '' }),                             // no: sin fecha de entrada
    ]
    assert.deepEqual(familiasSinResponsable(leads, '2026-12-21').map(l => l.id), ['CLI-9201', 'CLI-9202'])
  })
  test('el texto es HTML válido para Telegram aunque el nombre traiga símbolos', () => {
    const t = textoAvisoCml(lead({ nombre: 'Ana <Pérez> & familia' }))
    assert.ok(!/<(?!\/?b>)/.test(t.replace(/&lt;|&gt;|&amp;/g, '')), 'sin etiquetas sueltas')
    assert.match(t, /22\/12\/2026/)
  })
})

describe('cron cml-sin-responsable', () => {
  const fetchHarness = globalThis.fetch
  let listar: any[] = []
  let llamadasPuente = 0
  beforeEach(() => {
    limpiar()
    llamadasPuente = 0
    Object.assign(process.env, { CML_PUENTE_URL: 'https://script.google.com/macros/s/puente-ficticio/exec', CML_PUENTE_TOKEN: 'token-ficticio' })
    delete process.env.CML_ALERTA_DESDE
    listar = [
      { id: 'CLI-9301', fechaEntrada: '2026-12-22', nombre: 'Familia nueva', whatsapp: '', ubicacion: '', estado: 'Nuevo', responsable: '', ultimoContacto: '', proximaAccion: '', fechaProxima: '', campana: 'navidad', calificacion: '' },
      { id: 'CLI-9302', fechaEntrada: '2026-12-22', nombre: 'Familia asignada', whatsapp: '', ubicacion: '', estado: 'Nuevo', responsable: 'Lucho', ultimoContacto: '', proximaAccion: '', fechaProxima: '', campana: 'navidad', calificacion: '' },
      { id: 'CLI-0005', fechaEntrada: '2026-08-23', nombre: 'Histórica', whatsapp: '', ubicacion: '', estado: 'Contactado', responsable: '', ultimoContacto: '', proximaAccion: '', fechaProxima: '', campana: '', calificacion: 'Familia válida' },
    ]
    globalThis.fetch = (async (input: any, init?: any) => {
      const url = typeof input === 'string' ? input : input.url ?? String(input)
      if (String(url).startsWith('https://script.google.com/')) {
        llamadasPuente++
        const { accion } = JSON.parse(String(init?.body))
        assert.equal(accion, 'listar', 'el aviso solo lee la hoja')
        return Response.json({ ok: true, data: listar })
      }
      return fetchHarness(input, init)
    }) as any
  })
  afterEach(() => {
    globalThis.fetch = fetchHarness
    delete process.env.CML_ALERTA_DESDE; delete process.env.CML_PUENTE_URL; delete process.env.CML_PUENTE_TOKEN
  })

  test('exige el secreto del cron', async () => {
    assert.equal((await cmlCron(cron('cml-sin-responsable', null))).status, 401)
  })

  test('sin CML_ALERTA_DESDE está apagado: no lee la hoja ni avisa, pero marca su latido', async () => {
    const r = await (await cmlCron(cron('cml-sin-responsable'))).json()
    assert.equal(r.estado, 'apagado')
    assert.equal(llamadasPuente, 0)
    assert.equal(net.tg.length, 0)
    assert.ok(db.rows('telegram_estados').some((e) => e.chat_id === 'cron:cml-sin-responsable'))
  })

  test('encendido: avisa una vez por familia nueva sin responsable y deja la tarea en el panel', async () => {
    process.env.CML_ALERTA_DESDE = '2026-12-21'
    const r1 = await (await cmlCron(cron('cml-sin-responsable'))).json()
    assert.deepEqual([r1.revisadas, r1.sinResponsable, r1.avisadas], [3, 1, 1])
    assert.equal(tgPara('999').length, 1)
    assert.match(tgPara('999')[0].text, /CLI-9301/)
    assert.ok(db.rows('admin_flags').some((f) => /CLI-9301/.test(String(f.nota)) && f.resuelto === false), 'tarea en la bandeja del panel')
    // La siguiente hora no repite el mismo lead.
    const r2 = await (await cmlCron(cron('cml-sin-responsable'))).json()
    assert.equal(r2.avisadas, 0)
    assert.equal(tgPara('999').length, 1)
  })

  test('si el puente falla responde 502 y no marca latido (el vigilante de crons avisa)', async () => {
    process.env.CML_ALERTA_DESDE = '2026-12-21'
    globalThis.fetch = (async (input: any, init?: any) => {
      const url = typeof input === 'string' ? input : input.url ?? String(input)
      if (String(url).startsWith('https://script.google.com/')) return Response.json({ ok: false, error: 'Error interno' })
      return fetchHarness(input, init)
    }) as any
    const original = console.error
    console.error = () => {}
    try {
      assert.equal((await cmlCron(cron('cml-sin-responsable'))).status, 502)
    } finally { console.error = original }
    assert.ok(!db.rows('telegram_estados').some((e) => e.chat_id === 'cron:cml-sin-responsable'))
  })
})
