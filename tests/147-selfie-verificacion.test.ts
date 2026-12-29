/* eslint-disable */
// Selfie de llegada con verificación del cliente (2026-12-17): el cliente compara la selfie con el perfil y con su casa y puede decir
// «no es mi compita» (detiene la visita y avisa al equipo con urgencia), «no es mi casa» (el compita revisa la dirección) o «no se ve bien» (otra foto).
import { db, limpiar, req, session, mkCliente, mkCompita, mkVisita, tgText, tgBtn, tgPara, cron, hoyVEstr, confirmarLlegada, avisosAdmin } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { POST as webhook } from '@/app/api/telegram-webhook/route'
import { POST as cronInicio } from '@/app/api/cron/aviso-inicio-visita/route'
import { GET as llegadaGet, POST as llegadaPost } from '@/app/api/visita/llegada/route'
import { POST as selfiePost } from '@/app/api/visita/llegada-selfie/route'
import { POST as confirmarPost } from '@/app/api/visita/confirmar-inicio/route'
import { limpiarCacheAjustes, setAjuste } from '@/lib/ajustes'

const CHAT = '9902'
beforeEach(async () => { limpiar(); limpiarCacheAjustes(); await setAjuste({ clave: 'llegada_foto_obligatoria', valor: 1, actor: 'admin:a' }); limpiarCacheAjustes() })
const como = (u: any) => { session.user = { id: u.id, email: u.email } }
const fila = () => db.rows('visitas')[0]
const enlace = () => (tgPara(CHAT).flatMap((m: any) => (m.markup?.inline_keyboard ?? []).flat()).filter((x: any) => x.url).at(-1)?.url as string).split('/').pop()!
const selfie = (t: string = enlace()) => {
  const fd = new FormData(); fd.append('token', t); fd.append('foto', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: 'image/jpeg' }), 's.jpg')
  return selfiePost(req('/api/visita/llegada-selfie', { method: 'POST', body: fd }))
}
async function mundo() {
  const compita = mkCompita({ telegram_chat_id: CHAT, nombre: 'María Pérez', foto_url: 'https://fotos.test/maria.jpg' }); const cliente = mkCliente({ nombre: 'Carolina Pérez', email: 'caro@mail.test' })
  db.seed('pagos_plan', { usuario_id: cliente.id, tipo: 'plan', plan: 'quincenal', visitas: 2, monto_usd: 60, metodo: 'zelle', inicio: new Date(Date.now() - 86400_000).toISOString(), vence: new Date(Date.now() + 40 * 86400_000).toISOString(), estado: 'activo' })
  mkVisita(cliente, compita, { estado: 'programada', fecha_programada: hoyVEstr(), hora_inicio_programada: '09:00', hora_fin_programada: '11:00', created_at: new Date(Date.now() - 3600_000).toISOString() })
  await webhook(tgText(CHAT, '▶️ Iniciar visita')); assert.equal((await selfie()).status, 200)
  return { compita, cliente }
}
const responder = (motivo: string) => llegadaPost(req('/api/visita/llegada', { json: { accion: 'rechazar', motivo } }))
const ultimoTg = () => tgPara(CHAT).at(-1)!.text as string

describe('el cliente compara la selfie', () => {
  test('ve la foto de perfil del compita junto a la selfie', async () => {
    const { cliente } = await mundo(); como(cliente)
    const d = (await (await llegadaGet()).json()).data
    assert.equal(d.llego, true); assert.equal(d.compita_foto, 'https://fotos.test/maria.jpg'); assert.equal(d.compita_nombre, 'María Pérez'); assert.equal(d.rechazo ?? null, null)
  })

  test('"No es mi compita": detiene la visita, el compita espera afuera y el equipo recibe una alerta urgente', async () => {
    const { cliente } = await mundo(); como(cliente)
    assert.equal((await responder('no_compita')).status, 200)
    assert.equal(fila().llegada_rechazo, 'no_compita'); assert.ok(fila().llegada_rechazo_en)
    assert.match(ultimoTg(), /no eres la persona de tu perfil/); assert.match(ultimoTg(), /Espera afuera/)
    assert.ok(db.rows('actividad_admin').some((a) => a.nivel === 'urgente' && a.categoria === 'llegada_no_es_compita'), 'alerta urgente al equipo')
    assert.ok(db.rows('eventos').some((e) => e.tipo === 'llegada_registrada' && e.datos?.motivo === 'no_compita'))
    const d = (await (await llegadaGet()).json()).data; assert.equal(d.rechazo, 'no_compita')
  })

  test('con "no es mi compita" el compita no puede iniciar, el cron no auto-confirma y el cliente tampoco confirma por error', async () => {
    const { cliente } = await mundo(); como(cliente)
    await webhook(tgBtn(CHAT, '✅ Sí, iniciar')); assert.equal(fila().estado, 'confirmando_inicio')
    await responder('no_compita')
    fila().confirmando_inicio_en = new Date(Date.now() - 10 * 60_000).toISOString()
    await cronInicio(cron('aviso-inicio-visita'))
    assert.equal(fila().estado, 'confirmando_inicio', 'el cron NO la auto-confirma')
    const r = await confirmarPost(req('/api/visita/confirmar-inicio', { json: { visitaId: fila().id } }))
    assert.equal(r.status, 409); assert.equal(fila().estado, 'confirmando_inicio')
  })

  test('antes de responder nada, el cron sí auto-confirma como siempre', async () => {
    await mundo(); await webhook(tgBtn(CHAT, '✅ Sí, iniciar'))
    fila().confirmando_inicio_en = new Date(Date.now() - 10 * 60_000).toISOString()
    await cronInicio(cron('aviso-inicio-visita')); assert.equal(fila().estado, 'en_curso')
  })

  test('el compita que toca Iniciar con la visita detenida recibe el aviso de esperar y no avanza', async () => {
    const { cliente } = await mundo(); como(cliente); await responder('no_compita')
    await webhook(tgText(CHAT, '▶️ Iniciar visita')); await webhook(tgText(CHAT, '✅ Sí, iniciar'))
    assert.equal(fila().estado, 'programada')
  })

  test('"No es mi casa": el compita revisa la dirección, el equipo lo ve sin urgencia y la visita no se detiene', async () => {
    const { cliente } = await mundo(); como(cliente)
    assert.equal((await responder('no_casa')).status, 200)
    assert.equal(fila().llegada_rechazo, 'no_casa'); assert.match(ultimoTg(), /no es su casa/); assert.match(ultimoTg(), /dirección/)
    assert.ok(!db.rows('actividad_admin').some((a) => a.nivel === 'urgente'))
    await webhook(tgBtn(CHAT, '✅ Sí, iniciar')); assert.equal(fila().estado, 'confirmando_inicio', 'no bloquea: el cliente decide')
  })

  test('"No se ve bien": el compita recibe un enlace NUEVO, y la foto nueva borra el rechazo', async () => {
    const { cliente } = await mundo(); como(cliente); const viejo = enlace()
    await responder('no_se_ve'); assert.match(ultimoTg(), /no logró ver bien/)
    const nuevo = enlace(); assert.notEqual(nuevo, viejo)
    assert.equal(fila().llegada_rechazo, 'no_se_ve')
    await webhook(tgText(CHAT, '▶️ Iniciar visita')); await webhook(tgText(CHAT, '✅ Sí, iniciar'))
    assert.equal(fila().estado, 'programada', 'sin la foto nueva no inicia')
    const t = enlace(); assert.equal((await selfie(t)).status, 200)
    assert.equal(fila().llegada_rechazo ?? null, null); assert.equal(db.rows('fotos_privadas').length, 2)
  })

  test('responder lo mismo dos veces no avisa dos veces; solo el cliente de esa visita puede responder', async () => {
    const { cliente } = await mundo(); como(cliente); await responder('no_casa'); const n = tgPara(CHAT).length
    await responder('no_casa'); assert.equal(tgPara(CHAT).length, n)
    como(mkCliente({ email: 'otro@mail.test' })); assert.equal((await responder('no_compita')).status, 404)
    assert.equal(fila().llegada_rechazo, 'no_casa')
    session.user = null; assert.equal((await responder('no_compita')).status, 401)
    como(cliente); assert.equal((await responder('inventado')).status, 400)
  })
})

describe('textos y pantallas', () => {
  const tarjeta = readFileSync('components/portal/TarjetaEstado.tsx', 'utf8')
  const verificar = readFileSync('components/portal/VerificarLlegada.tsx', 'utf8')
  const camara = readFileSync('app/llegada/[token]/SelfieLlegada.tsx', 'utf8')
  test('la tarjeta muestra la comparación solo al cliente real, no al equipo en vista previa', () => {
    assert.match(tarjeta, /estado === 'compita_llego' && !vistaPrevia && <VerificarLlegada/)
  })
  test('las tres respuestas existen (detrás de «Algo no cuadra»), cada botón lleva su ⓘ y las fotos tienen texto alternativo', () => {
    for (const t of ['No es mi compita', 'No es mi casa', 'No se ve bien']) assert.match(verificar, new RegExp(t))
    assert.equal((verificar.match(/info="/g) ?? []).length, 4)
    assert.match(verificar, /alt=\{`Foto de perfil de/); assert.match(verificar, /alt="Selfie que se tomó tu compita/)
  })
  test('la selfie se toma con la cámara en vivo: no hay selector de archivos ni galería', () => {
    assert.match(camara, /getUserMedia/); assert.match(camara, /facingMode: 'user'/)
    assert.doesNotMatch(camara, /type="file"/); assert.doesNotMatch(camara, /capture=/)
  })
})
