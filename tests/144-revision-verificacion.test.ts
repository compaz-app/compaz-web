/* eslint-disable */
// Revisión de la verificación por partes (decidido 2026-12-19): la cédula puede estar aprobada y los antecedentes con problema (borrosos).
// Verificar exige cédula y antecedentes aprobados; «Pedir otro documento» manda un enlace de un solo uso por correo y Telegram.
import { db, session, limpiar, req, mkCompita, emailsA, tgPara, conVerificacion } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { POST as revisar } from '@/app/api/admin/revisar-verificacion/route'
import { POST as pedir } from '@/app/api/admin/pedir-documento/route'
import { GET as leerVerificacionRuta } from '@/app/api/admin/verificacion-compita/route'
import { POST as toggleVerificado } from '@/app/api/admin/toggle-verificado/route'
import { GET as estadoEnlace } from '@/app/api/verificacion/reenviar/route'
import { leerEnlaceReenvio, reemplazarDocumento, documentosFaltantes, resumenRevision, textoPedirDocumento } from '@/lib/revision-verificacion'

beforeEach(() => limpiar())
const adm = () => { session.user = { id: 'adm', email: 'admin@compaz.test' } }
const rev = (id: string, parte: string, estado: string, extra: any = {}) => revisar(req('/api/admin/revisar-verificacion', { json: { compita_id: id, parte, estado, ...extra } }))
const nuevo = () => conVerificacion(mkCompita({ nombre: 'Carlos Lira', email: 'carlos@mail.test', estado: 'inactivo', verificado: false }), false)
const fila = (id: string): any => db.rows('compita_verificacion').find((v: any) => v.compita_id === id)

describe('revisión de la verificación por partes', () => {
  test('sin sesión de administrador, 401', async () => {
    const c = nuevo(); session.user = null as any
    assert.equal((await rev(c.id, 'cedula', 'aprobado')).status, 401)
  })

  test('aprueba la cédula y marca los antecedentes con problema, cada uno por su lado', async () => {
    const c = nuevo(); adm()
    assert.equal((await rev(c.id, 'cedula', 'aprobado')).status, 200)
    assert.equal((await rev(c.id, 'antecedentes', 'problema', { motivo: 'borroso', nota: 'No se ve el nombre' })).status, 200)
    const r = fila(c.id).revision
    assert.equal(r.cedula.estado, 'aprobado'); assert.equal(r.cedula.por, 'admin@compaz.test')
    assert.equal(r.antecedentes.estado, 'problema'); assert.equal(r.antecedentes.motivo, 'borroso'); assert.equal(r.antecedentes.nota, 'No se ve el nombre')
    assert.equal(resumenRevision(r), 'Verificación: cédula aprobada · antecedentes con problema')
    const g = await (await leerVerificacionRuta(req(`/api/admin/verificacion-compita?id=${c.id}`))).json()
    assert.equal(g.data.revision.antecedentes.estado, 'problema')
  })

  test('un problema exige motivo de la lista y solo aplica a documentos', async () => {
    const c = nuevo(); adm()
    assert.equal((await rev(c.id, 'cedula', 'problema')).status, 400)
    assert.equal((await rev(c.id, 'cedula', 'problema', { motivo: 'inventado' })).status, 400)
    assert.equal((await rev(c.id, 'redes', 'problema', { motivo: 'borroso' })).status, 400)
    assert.equal((await rev(c.id, 'cedula', 'problema', { motivo: 'borroso', nota: 'x'.repeat(301) })).status, 400)
    assert.deepEqual(fila(c.id).revision, {})
  })

  test('«pendiente» deshace una marca', async () => {
    const c = nuevo(); adm()
    await rev(c.id, 'cedula', 'aprobado'); assert.equal((await rev(c.id, 'cedula', 'pendiente')).status, 200)
    assert.equal(fila(c.id).revision.cedula, undefined)
  })

  test('verificar exige cédula Y antecedentes aprobados, y dice cuál falta', async () => {
    const c = nuevo(); adm()
    c.descripcion = 'Perfil lleno'; c.servicios = ['Compañía']; c.horarios_disponibles = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }]
    const ver = () => toggleVerificado(req('/api/admin/toggle-verificado', { json: { compita_id: c.id, verificado: true } }))
    let r = await ver(); assert.equal(r.status, 409); assert.match((await r.json()).error, /la cédula y los antecedentes penales/)
    await rev(c.id, 'cedula', 'aprobado')
    r = await ver(); assert.equal(r.status, 409); assert.match((await r.json()).error, /los antecedentes penales/); assert.doesNotMatch((await r.json().catch(() => ({ error: '' }))).error ?? '', /cédula/)
    await rev(c.id, 'antecedentes', 'problema', { motivo: 'ilegible' })
    assert.equal((await ver()).status, 409, 'un documento con problema no cuenta como aprobado')
    await rev(c.id, 'antecedentes', 'aprobado')
    assert.equal((await ver()).status, 200); assert.equal(c.verificado, true)
    assert.deepEqual(documentosFaltantes(fila(c.id).revision), [])
  })
})

describe('pedir otro documento', () => {
  const ped = (id: string, documento: string) => pedir(req('/api/admin/pedir-documento', { json: { compita_id: id, documento } }))

  test('exige que antes esté marcado con problema', async () => {
    const c = nuevo(); adm()
    const r = await ped(c.id, 'antecedentes'); assert.equal(r.status, 409); assert.match((await r.json()).error, /con problema/)
  })

  test('avisa por correo y Telegram con el texto amable y un enlace de un solo uso', async () => {
    const c = nuevo(); adm()
    await rev(c.id, 'cedula', 'aprobado'); await rev(c.id, 'antecedentes', 'problema', { motivo: 'borroso', nota: 'No se ve tu nombre.' })
    const r = await ped(c.id, 'antecedentes'); assert.equal(r.status, 200)
    const j = (await r.json()).data
    assert.match(j.enlace, /\/documento\?token=[0-9a-f]{40}$/); assert.equal(j.correo, true); assert.equal(j.telegram, true)
    const mail = emailsA('carlos@mail.test')[0]
    assert.match(String(mail.html), /Tu cédula quedó lista/); assert.match(String(mail.html), /salió borrosa/); assert.match(String(mail.html), /No se ve tu nombre/)
    const tg = tgPara(c.telegram_chat_id)[0]; assert.match(tg.text, /documento\?token=/); assert.match(tg.text, /Hola, Carlos Lira/)
    assert.doesNotMatch(String(mail.html), /Invalid|undefined/)
  })

  test('un enlace nuevo anula el anterior', async () => {
    const c = nuevo(); adm(); await rev(c.id, 'cedula', 'problema', { motivo: 'cortado' })
    const t1 = (await (await ped(c.id, 'cedula')).json()).data.enlace.split('token=')[1]
    const t2 = (await (await ped(c.id, 'cedula')).json()).data.enlace.split('token=')[1]
    assert.equal(await leerEnlaceReenvio(t1), null); assert.ok(await leerEnlaceReenvio(t2))
  })

  test('subir el documento nuevo reemplaza la ruta, deja esa parte pendiente, conserva la otra y gasta el enlace', async () => {
    const c = nuevo(); adm()
    await rev(c.id, 'cedula', 'aprobado'); await rev(c.id, 'antecedentes', 'problema', { motivo: 'borroso' })
    const t = (await (await ped(c.id, 'antecedentes')).json()).data.enlace.split('token=')[1]
    const e = await leerEnlaceReenvio(t); assert.ok(e); assert.equal(e!.documento, 'antecedentes'); assert.equal(e!.nombre, 'Carlos Lira')
    assert.equal((await (await estadoEnlace(req(`/api/verificacion/reenviar?token=${t}`))).json()).data.valido, true)
    await reemplazarDocumento(t, e!, 'reenvios/x/antecedentes-2.pdf')
    const f = fila(c.id); assert.equal(f.antecedentes_ruta, 'reenvios/x/antecedentes-2.pdf')
    assert.equal(f.revision.antecedentes, undefined); assert.equal(f.revision.cedula.estado, 'aprobado')
    assert.equal(await leerEnlaceReenvio(t), null)
    assert.equal((await (await estadoEnlace(req(`/api/verificacion/reenviar?token=${t}`))).json()).data.valido, false)
  })

  test('un enlace vencido o inventado no sirve', async () => {
    const c = nuevo(); adm(); await rev(c.id, 'cedula', 'problema', { motivo: 'vencido' })
    const t = (await (await ped(c.id, 'cedula')).json()).data.enlace.split('token=')[1]
    db.rows('reenvio_documento_tokens')[0].expires_at = new Date(Date.now() - 1000).toISOString()
    assert.equal(await leerEnlaceReenvio(t), null); assert.equal(await leerEnlaceReenvio('inventado'), null)
  })

  test('el texto no menciona al otro documento si no está aprobado', () => {
    const t = textoPedirDocumento({ nombre: 'Ana', documento: 'cedula', motivo: 'cortado', rev: {} })
    assert.doesNotMatch(t.detalle, /quedó lista/); assert.match(t.detalle, /aparece cortado/)
  })
})
