/* eslint-disable */
// Compitas del CMC (decidido 2026-12-18): tras ser habilitados reciben la planilla de inscripción; la planilla completa su perfil
// ya existente (no crea otro) y NO se pueden verificar sin su verificación (cédula, antecedentes, referencias, declaración).
import { db, session, limpiar, req, mkCompita, emailsA, verif, conVerificacion } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { POST as registrar } from '@/app/api/onboarding/registrar/route'
import { GET as validarToken } from '@/app/api/onboarding/validar-token/route'
import { POST as toggleVerificado } from '@/app/api/admin/toggle-verificado/route'
import { crearInvitacionPlanillaCmc } from '@/lib/inscripcion-cmc'

beforeEach(() => limpiar())

describe('planilla para compitas del CMC', () => {
  const cmc = () => mkCompita({ codigo: 'COM-0900', nombre: 'Carlos Lira', email: 'carlos@mail.test', estado: 'inactivo', verificado: false, descripcion: null, servicios: [], horarios_disponibles: [], telefono: null })
  const token = async (c: any) => (await crearInvitacionPlanillaCmc(c.id)).split('token=')[1]
  const cuerpo = (t: string, o: any = {}) => ({ token: t, ...verif(t), nombre: 'Carlos Lira', email: 'carlos@mail.test', telefono: '0412 123 4567', zona: 'Caracas', descripcion: 'Estudiante de Ciencias Políticas', servicios: ['Compañía'], horarios_disponibles: [{ dia: 'lunes', inicio: '09:00', fin: '11:00' }, { dia: 'martes', inicio: '09:00', fin: '10:00' }], ...o })

  test('la invitación valida y precarga el nombre y el correo del compita del CMC', async () => {
    const c = cmc(); const t = await token(c)
    const r = await (await validarToken(req(`/api/onboarding/validar-token?token=${t}`))).json()
    assert.equal(r.valido, true); assert.equal(r.precarga.nombre, 'Carlos Lira'); assert.equal(r.precarga.email, 'carlos@mail.test'); assert.deepEqual(r.precarga.servicios, [])
  })

  test('la planilla COMPLETA el perfil existente: no crea otro, guarda la verificación y sigue inactivo', async () => {
    const c = cmc(); const t = await token(c)
    const res = await registrar(req('/api/onboarding/registrar', { json: cuerpo(t) }))
    assert.equal(res.status, 200)
    assert.equal(db.rows('compitas').length, 1, 'no se duplica')
    assert.equal(c.estado, 'inactivo'); assert.equal(c.verificado, false)
    assert.equal(c.zona, 'Caracas'); assert.ok(c.telefono)
    assert.equal(db.rows('compita_verificacion').length, 1)
    assert.equal(db.rows('compita_verificacion')[0].compita_id, c.id)
    assert.ok(emailsA('carlos@mail.test').length >= 1, 'recibe el correo de Telegram al terminar')
  })

  test('al completar la planilla el equipo recibe una tarea en la Bandeja (y no se duplica)', async () => {
    const c = cmc(); const t = await token(c)
    assert.equal((await registrar(req('/api/onboarding/registrar', { json: cuerpo(t) }))).status, 200)
    const act = db.rows('actividad_admin').filter((a: any) => a.entidad_id === c.id && a.categoria === 'verificacion')
    assert.equal(act.length, 1); assert.equal(act[0].nivel, 'tarea')
    assert.match(act[0].resumen, /completó su planilla/); assert.match(act[0].resumen, /viene del CMC/)
  })

  test('sin invitación del CMC, un correo de un compita del CMC sigue rechazándose (409)', async () => {
    cmc(); db.seed('onboarding_tokens', { token: 'tok-normal', expires_at: new Date(Date.now() + 86_400_000).toISOString() })
    assert.equal((await registrar(req('/api/onboarding/registrar', { json: cuerpo('tok-normal') }))).status, 409)
  })

  test('sin verificación no se puede verificar (409 con motivo); con verificación sí', async () => {
    const c = cmc()
    c.descripcion = 'Perfil lleno'; c.servicios = ['Compañía']; c.horarios_disponibles = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }]
    session.user = { id: 'adm', email: 'admin@compaz.test' }
    const r = await toggleVerificado(req('/api/admin/toggle-verificado', { json: { compita_id: c.id, verificado: true } }))
    assert.equal(r.status, 409); assert.match((await r.json()).error, /verificación/)
    assert.equal(c.verificado, false)
  })
})

import { POST as rechazar } from '@/app/api/admin/rechazar-compita/route'
describe('rechazar con motivo', () => {
  const adm = () => { session.user = { id: 'adm', email: 'admin@compaz.test' } }
  const nuevo = () => mkCompita({ estado: 'inactivo', verificado: false })
  const rech = (id: string, motivo: unknown) => rechazar(req('/api/admin/rechazar-compita', { json: { compita_id: id, motivo } }))

  test('sin motivo o con motivo corto no rechaza; con motivo guarda quién, cuándo y por qué', async () => {
    const c = nuevo(); adm()
    assert.equal((await rech(c.id, '')).status, 400)
    assert.equal((await rech(c.id, 'corto')).status, 400)
    assert.equal(c.rechazo_motivo ?? null, null)
    assert.equal((await rech(c.id, 'La cédula no coincide con el certificado')).status, 200)
    assert.equal(c.estado, 'inactivo'); assert.equal(c.verificado, false)
    assert.equal(c.rechazo_motivo, 'La cédula no coincide con el certificado'); assert.equal(c.rechazado_por, 'admin@compaz.test'); assert.ok(c.rechazado_en)
  })
  test('no rechaza a uno ya verificado ni a uno bloqueado (409 con explicación)', async () => {
    adm()
    const v = mkCompita({ verificado: true }); const rv = await rech(v.id, 'Motivo suficientemente largo')
    assert.equal(rv.status, 409); assert.match((await rv.json()).error, /Quitar verificación/); assert.equal(v.verificado, true)
    const b = mkCompita({ estado: 'bloqueado', verificado: false }); assert.equal((await rech(b.id, 'Motivo suficientemente largo')).status, 409)
  })
  test('sin sesión de administrador, 401; y verificar después borra el rechazo', async () => {
    const c = nuevo(); session.user = null as any
    assert.equal((await rech(c.id, 'Motivo suficientemente largo')).status, 401)
    adm(); await rech(c.id, 'Motivo suficientemente largo')
    c.descripcion = 'Perfil lleno'; c.servicios = ['Compañía']; c.horarios_disponibles = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }]
    conVerificacion(c)
    assert.equal((await toggleVerificado(req('/api/admin/toggle-verificado', { json: { compita_id: c.id, verificado: true } }))).status, 200)
    assert.equal(c.rechazo_motivo, null); assert.equal(c.verificado, true)
  })
})
