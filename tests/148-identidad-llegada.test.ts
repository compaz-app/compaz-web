/* eslint-disable */
// Destrabar la visita detenida por «no es mi compita» (2026-12-17): solo el administrador decide; «continuar» la libera; «cancelar» la cancela sin costo y
// bloquea al compita; y no se espera sin límite (10 min: segunda alerta; 30 min: se cancela sin costo, sin bloquear).
import { db, limpiar, req, session, mkCliente, mkCompita, mkVisita, tgText, tgBtn, tgPara, hoyVEstr, net } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { POST as webhook } from '@/app/api/telegram-webhook/route'
import { POST as llegadaPost } from '@/app/api/visita/llegada/route'
import { POST as selfiePost } from '@/app/api/visita/llegada-selfie/route'
import { POST as identidadPost } from '@/app/api/admin/identidad-llegada/route'
import { resolverIdentidad, procesarIdentidadPendiente } from '@/lib/llegada-identidad'
import { cargarBandeja } from '@/lib/panel-bandeja'
import { resolverActor } from '@/lib/permisos'
import { cupoDelPlan } from '@/lib/visitas'
import { limpiarCacheAjustes, setAjuste } from '@/lib/ajustes'

const CHAT = '9903'
beforeEach(async () => { limpiar(); limpiarCacheAjustes(); await setAjuste({ clave: 'llegada_foto_obligatoria', valor: 1, actor: 'admin:a' }); limpiarCacheAjustes() })
const fila = () => db.rows('visitas')[0]
const enlace = () => (tgPara(CHAT).flatMap((m: any) => (m.markup?.inline_keyboard ?? []).flat()).filter((x: any) => x.url).at(-1)?.url as string).split('/').pop()!
const selfie = () => {
  const fd = new FormData(); fd.append('token', enlace()); fd.append('foto', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])], { type: 'image/jpeg' }), 's.jpg')
  return selfiePost(req('/api/visita/llegada-selfie', { method: 'POST', body: fd }))
}
const ultimo = () => tgPara(CHAT).at(-1)!.text as string
const ADMIN = 'admin@compaz.test'
const actorAdmin = () => resolverActor('id-admin', ADMIN, null)!
async function detenida(antesDeRechazar?: () => Promise<unknown>) {
  const compita = mkCompita({ telegram_chat_id: CHAT, nombre: 'María Pérez' }); const cliente = mkCliente({ nombre: 'Carolina Pérez', email: 'caro@mail.test' })
  db.seed('pagos_plan', { usuario_id: cliente.id, tipo: 'plan', plan: 'quincenal', visitas: 2, monto_usd: 60, metodo: 'zelle', inicio: new Date(Date.now() - 86400_000).toISOString(), vence: new Date(Date.now() + 40 * 86400_000).toISOString(), estado: 'activo' })
  mkVisita(cliente, compita, { estado: 'programada', fecha_programada: hoyVEstr(), hora_inicio_programada: '09:00', hora_fin_programada: '11:00', created_at: new Date(Date.now() - 3600_000).toISOString() })
  await webhook(tgText(CHAT, '▶️ Iniciar visita')); await selfie()
  if (antesDeRechazar) await antesDeRechazar()
  session.user = { id: cliente.id, email: cliente.email }
  await llegadaPost(req('/api/visita/llegada', { json: { accion: 'rechazar', motivo: 'no_compita' } }))
  session.user = null
  assert.equal(fila().llegada_rechazo, 'no_compita')
  return { compita, cliente }
}
const decidir = (decision: string, correo: string | null = ADMIN) => { session.user = correo ? { id: 'u-' + correo, email: correo } : null; return identidadPost(req('/api/admin/identidad-llegada', { json: { visita_id: db.rows('visitas')[0]?.id ?? 'x', decision } })) }

describe('la tarea de la Bandeja', () => {
  test('la alerta abre una tarea de identidad con la acción solo para el administrador; un colaborador la ve apagada con la razón', async () => {
    await detenida()
    const t = (await cargarBandeja(actorAdmin())).find((x) => x.tipo === 'llegada_no_es_compita')!
    assert.ok(t, 'hay tarea'); assert.equal(t.accion?.tipo, 'identidad'); assert.equal((t.accion as any).visitaId, fila().id)
    const colab = resolverActor('c', 'colab@compaz.test', { correo: 'colab@compaz.test', activo: true, permisos: { atender: true, pagos: true, cuentas: true, telefonos: true } })!
    db.seed('equipo', { correo: 'colab@compaz.test', nombre: 'colab', permisos: { atender: true }, activo: true, creado_por: ADMIN })
    const tc = (await cargarBandeja(colab)).find((x) => x.tipo === 'llegada_no_es_compita')!
    assert.equal(tc.accion?.tipo, 'bloqueada'); assert.match((tc.accion as any).motivo, /administrador/)
  })
})

describe('«Era ella, continuar»', () => {
  test('libera la visita, el compita recibe el botón de iniciar, el cliente ve la verificación y la tarea se cierra', async () => {
    const { cliente } = await detenida()
    assert.equal((await decidir('continuar')).status, 200)
    assert.equal(fila().llegada_rechazo ?? null, null); assert.equal(fila().llegada_resolucion, 'identidad_confirmada')
    assert.match(ultimo(), /confirmó tu identidad/); assert.match(ultimo(), /Iniciar visita/)
    assert.ok(db.rows('admin_flags').filter((f) => f.tipo === 'llegada_no_es_compita').every((f) => f.resuelto))
    assert.ok(db.rows('eventos').some((e) => e.datos?.accion === 'identidad_confirmada'))
    const { GET } = await import('@/app/api/visita/llegada/route'); session.user = { id: cliente.id, email: cliente.email }
    assert.equal((await (await GET()).json()).data.identidad_verificada, true)
    // y la visita ya puede iniciar
    session.user = null; await webhook(tgText(CHAT, '▶️ Iniciar visita')); await webhook(tgBtn(CHAT, '✅ Sí, iniciar'))
    assert.equal(fila().estado, 'confirmando_inicio')
  })

  test('si ya estaba en confirmando_inicio, el cliente recupera sus 5 minutos completos (el cron no la auto-confirma de golpe)', async () => {
    await detenida(() => webhook(tgBtn(CHAT, '✅ Sí, iniciar')))
    assert.equal(fila().estado, 'confirmando_inicio')
    fila().confirmando_inicio_en = new Date(Date.now() - 20 * 60_000).toISOString()
    await decidir('continuar')
    assert.ok(Date.now() - new Date(fila().confirmando_inicio_en).getTime() < 60_000)
    assert.match(ultimo(), /confirmará el inicio/)
  })

  test('una segunda decisión sobre la misma visita no hace nada (409)', async () => {
    await detenida(); await decidir('continuar')
    assert.equal((await decidir('continuar')).status, 409); assert.equal((await decidir('cancelar')).status, 409)
  })
})

describe('«No era ella, cancelar»', () => {
  test('cancela sin costo para el cliente, avisa a los dos y bloquea al compita', async () => {
    const { compita, cliente } = await detenida()
    const antes = (await cupoDelPlan(cliente.id))!.restantes
    assert.equal((await decidir('cancelar')).status, 200)
    assert.equal(db.rows('visitas').length, 0, 'la visita ya no existe')
    assert.equal((await cupoDelPlan(cliente.id))!.restantes, antes + 1, 'el crédito vuelve')
    const c = db.rows('cancelaciones')[0]; assert.equal(c.cancelado_por, 'admin'); assert.equal(c.cuenta_como_usada, false); assert.match(c.justificada_por, /^admin:/)
    assert.ok(tgPara(CHAT).some((m: any) => /La visita se canceló/.test(m.text) && /No entres/.test(m.text)), 'el compita fue avisado ANTES de perder su Telegram')
    assert.equal(db.rows('compitas').find((x) => x.id === compita.id)!.estado, 'bloqueado')
    assert.ok(db.rows('novedades_cliente').some((n) => n.tipo === 'cancelacion_equipo_cliente'))
    assert.ok(db.rows('admin_flags').filter((f) => f.tipo === 'llegada_no_es_compita').every((f) => f.resuelto))
  })
})

describe('quién puede decidir', () => {
  test('sin sesión 401; un colaborador, aunque tenga todos los permisos de operación, 403; nada cambia', async () => {
    await detenida()
    db.seed('equipo', { correo: 'colab@compaz.test', nombre: 'c', permisos: { atender: true, pagos: true, cuentas: true, telefonos: true, monitorear: true }, activo: true, creado_por: ADMIN })
    assert.equal((await decidir('continuar', null)).status, 401)
    assert.equal((await decidir('continuar', 'colab@compaz.test')).status, 403)
    assert.equal(fila().llegada_rechazo, 'no_compita')
  })
  test('una decisión inválida se rechaza', async () => {
    await detenida(); assert.equal((await decidir('borrar')).status, 400)
  })
})

describe('no se espera sin límite', () => {
  const en = (min: number) => new Date(new Date(fila()!.llegada_rechazo_en).getTime() + min * 60_000)
  test('a los 10 minutos, una segunda alerta urgente (una sola vez); antes no', async () => {
    await detenida()
    const n = () => db.rows('actividad_admin').filter((a) => a.categoria === 'llegada_identidad_escalada').length
    await procesarIdentidadPendiente(en(9)); assert.equal(n(), 0)
    await procesarIdentidadPendiente(en(11)); await procesarIdentidadPendiente(en(12)); assert.equal(n(), 1)
    assert.equal(db.rows('actividad_admin').find((a) => a.categoria === 'llegada_identidad_escalada')!.nivel, 'urgente')
  })
  test('a los 30 minutos, se cancela sin costo, el compita se entera y NO queda bloqueado; el equipo recibe la alerta', async () => {
    const { compita, cliente } = await detenida(); const antes = (await cupoDelPlan(cliente.id))!.restantes
    const t31 = en(31), t32 = en(32)
    await procesarIdentidadPendiente(t31); await procesarIdentidadPendiente(t32)
    assert.equal(db.rows('visitas').length, 0); assert.equal((await cupoDelPlan(cliente.id))!.restantes, antes + 1)
    assert.ok(tgPara(CHAT).some((m: any) => /Puedes retirarte/.test(m.text)))
    assert.notEqual(db.rows('compitas').find((x) => x.id === compita.id)!.estado, 'bloqueado')
    assert.equal(db.rows('cancelaciones').length, 1, 'una sola vez')
    assert.ok(db.rows('actividad_admin').some((a) => a.categoria === 'llegada_identidad_sin_resolver' && a.nivel === 'urgente'))
  })
  test('el cron real de la escalera también corre este paso', async () => {
    await detenida(); fila().llegada_rechazo_en = new Date(Date.now() - 12 * 60_000).toISOString()
    const { POST } = await import('@/app/api/cron/escalera-avisos/route'); const { cron } = await import('./harness')
    await POST(cron('/api/cron/escalera-avisos'))
    assert.ok(db.rows('actividad_admin').some((a) => a.categoria === 'llegada_identidad_escalada'))
  })
})
