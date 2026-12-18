// Visita detenida por «no es mi compita» (2026-12-17): el administrador comprueba la identidad y decide. Dos salidas:
// 1. «Era ella, continuar»: se borra el rechazo, el cliente ve que el equipo verificó, y el compita sigue.
// 2. «No era ella, cancelar»: la visita se cancela SIN costo para el cliente (justificada, crédito devuelto), el cliente recibe el aviso neutro y el compita queda bloqueado.
// El compita no espera sin límite: a los 10 minutos sale una segunda alerta urgente y a los 30 la visita se cancela sin costo (sin bloquear: nadie la resolvió), con el compita avisado.
import { createAdminSupabase } from '@/lib/supabase-server'
import { registrarEvento } from '@/lib/eventos'
import { registrarCancelacion } from '@/lib/cancelaciones'
import { programarBorradoVisita } from '@/lib/fotos-privadas'
import { bloquearCompita } from '@/lib/compitas'
import { notificar } from '@/lib/avisos'
import { sendTelegramMessage, TECLADO_INICIO, TECLADO_SIN_VISITA } from '@/lib/telegram'
import { alertaAdmin } from '@/lib/alertas-admin'
import { reclamarUnaVez } from '@/lib/cron'
import { anotarAccion } from '@/lib/acciones-equipo'
import { esc } from '@/lib/html'

export const TIPO_TAREA_IDENTIDAD = 'llegada_no_es_compita'
export const ESCALADA_MIN = 10
export const CIERRE_MIN = 30
export type DecisionIdentidad = 'continuar' | 'cancelar'
export type ResultadoIdentidad = { ok: true } | { ok: false; status: number; error: string }

type Detenida = {
  id: string; usuario_id: string; compita_id: string; estado: string; created_at: string; fecha_programada: string | null; hora_inicio_programada: string | null
  llegada_rechazo: string | null; llegada_rechazo_en: string | null; llegada_en: string | null
  compita: { nombre: string; telegram_chat_id: string | null } | null; usuario: { nombre: string } | null
}
const COLS = 'id, usuario_id, compita_id, estado, created_at, fecha_programada, hora_inicio_programada, llegada_rechazo, llegada_rechazo_en, llegada_en, compita:compitas(nombre, telegram_chat_id), usuario:usuarios(nombre)'

async function visitaDetenida(visitaId: string): Promise<Detenida | null> {
  const { data } = await createAdminSupabase().from('visitas').select(COLS).eq('id', visitaId).eq('llegada_rechazo', 'no_compita').in('estado', ['programada', 'confirmando_inicio']).maybeSingle()
  return (data as unknown as Detenida | null) ?? null
}

const cerrarTareas = (visitaId: string, ahora: Date) =>
  createAdminSupabase().from('admin_flags').update({ resuelto: true, resuelto_at: ahora.toISOString() }).eq('tipo', TIPO_TAREA_IDENTIDAD).eq('entidad_id', visitaId).eq('resuelto', false)

async function avisarCompita(chat: string | null | undefined, texto: string, teclado?: Parameters<typeof sendTelegramMessage>[2]) {
  if (!chat) return
  try { await sendTelegramMessage(chat, texto, teclado) } catch (e) { console.error('[identidad] Telegram al compita:', e) }
}

/** Cancela la visita detenida sin costo para el cliente. `bloquear`: el compita queda bloqueado (se le avisa ANTES, porque bloquear le quita Telegram). */
async function cancelarSinCosto(v: Detenida, quien: string, motivo: string, textoCompita: string, bloquear: boolean, ahora: Date): Promise<boolean> {
  const admin = createAdminSupabase()
  const idCanc = await registrarCancelacion({ visitaId: v.id, compitaId: v.compita_id, usuarioId: v.usuario_id, canceladoPor: 'admin', fechaProgramada: v.fecha_programada, horaInicioProgramada: v.hora_inicio_programada, motivo, visitaCreadaEn: v.created_at, cuentaComoUsada: false, ahora })
  if (!idCanc) return false // si no quedó registrada no se borra nada
  await admin.from('cancelaciones').update({ justificada: true, justificada_por: `admin: ${quien}`, justificada_en: ahora.toISOString() }).eq('id', idCanc)
  await avisarCompita(v.compita?.telegram_chat_id, textoCompita, TECLADO_SIN_VISITA)
  if (v.llegada_en) await programarBorradoVisita(v.id, ahora) // la selfie se conserva el plazo normal por si el equipo investiga
  await admin.from('visitas').delete().eq('id', v.id).in('estado', ['programada', 'confirmando_inicio'])
  await notificar({ plantilla: 'cancelacion_equipo_cliente', canal: 'correo', destinatario: { tipo: 'cliente', id: v.usuario_id }, variables: { compitaId: v.compita_id, tipo: 'visita' }, entidad: 'cliente', entidadId: v.usuario_id, paso: 12, claveUnica: `cancel_equipo:${v.id}` })
  if (bloquear) await bloquearCompita(v.compita_id)
  return true
}

/** El administrador decide sobre una visita detenida. Solo el administrador (lo exige la ruta). */
export async function resolverIdentidad(visitaId: string, decision: DecisionIdentidad, actorCorreo: string, ahora: Date = new Date()): Promise<ResultadoIdentidad> {
  const v = await visitaDetenida(visitaId)
  if (!v) return { ok: false, status: 409, error: 'Esa visita ya no está detenida: alguien la resolvió o se canceló.' }
  const admin = createAdminSupabase()
  const nombreCmp = v.compita?.nombre ?? 'el compita'; const nombreCli = v.usuario?.nombre ?? 'el cliente'
  if (decision === 'continuar') {
    const cambios: Record<string, unknown> = { llegada_rechazo: null, llegada_rechazo_en: null, llegada_resolucion: 'identidad_confirmada' }
    if (v.estado === 'confirmando_inicio') cambios.confirmando_inicio_en = ahora.toISOString() // el cliente tiene sus 5 minutos completos, no se auto-confirma de golpe
    const { data: act } = await admin.from('visitas').update(cambios).eq('id', v.id).eq('llegada_rechazo', 'no_compita').select('id').maybeSingle()
    if (!act) return { ok: false, status: 409, error: 'Esa visita ya no está detenida: alguien la resolvió o se canceló.' }
    await cerrarTareas(v.id, ahora)
    await registrarEvento({ entidad: 'visita', entidadId: v.id, tipo: 'llegada_registrada', actor: `admin:${actorCorreo}`, datos: { accion: 'identidad_confirmada' } })
    await anotarAccion(actorCorreo, `confirmó la identidad de ${esc(nombreCmp)} en la visita de ${esc(nombreCli)} y la visita continúa`, { tipo: 'visita', id: v.id, nombre: nombreCli })
    if (v.estado === 'programada') await avisarCompita(v.compita?.telegram_chat_id, `✅ <b>El equipo confirmó tu identidad.</b>\n\nYa puedes continuar: toca ▶️ Iniciar visita.`, TECLADO_INICIO)
    else await avisarCompita(v.compita?.telegram_chat_id, `✅ <b>El equipo confirmó tu identidad.</b>\n\nTu cliente confirmará el inicio en unos minutos.`)
    return { ok: true }
  }
  const hecho = await cancelarSinCosto(v, actorCorreo, 'Identidad no verificada en la llegada', `🛑 <b>La visita se canceló.</b>\n\nNo entres. El equipo de Compaz te contactará.`, true, ahora)
  if (!hecho) return { ok: false, status: 500, error: 'No se pudo cancelar la visita. No se cambió nada: intenta de nuevo.' }
  await cerrarTareas(v.id, ahora)
  await registrarEvento({ entidad: 'cliente', entidadId: v.usuario_id, tipo: 'llegada_registrada', actor: `admin:${actorCorreo}`, datos: { accion: 'identidad_no_verificada', visita_id: v.id, compita_id: v.compita_id } })
  await anotarAccion(actorCorreo, `canceló la visita de ${esc(nombreCli)} porque no se comprobó la identidad de ${esc(nombreCmp)}, y bloqueó al compita`, { tipo: 'compita', id: v.compita_id, nombre: nombreCmp })
  return { ok: true }
}

/** La llama el cron cada 5 minutos: a los 10 minutos sin resolver, segunda alerta urgente; a los 30, se cancela sin costo y se avisa al compita. */
export async function procesarIdentidadPendiente(ahora: Date = new Date()): Promise<{ alertas: number; cierres: number }> {
  const { data } = await createAdminSupabase().from('visitas').select(COLS).eq('llegada_rechazo', 'no_compita').in('estado', ['programada', 'confirmando_inicio']).not('llegada_rechazo_en', 'is', null)
  const r = { alertas: 0, cierres: 0 }
  for (const v of (data ?? []) as unknown as Detenida[]) {
    const min = (ahora.getTime() - new Date(v.llegada_rechazo_en!).getTime()) / 60_000
    const nombreCmp = v.compita?.nombre ?? 'El compita'; const nombreCli = v.usuario?.nombre ?? 'el cliente'
    if (min >= CIERRE_MIN) {
      if (!(await reclamarUnaVez(`identidad_cierre:${v.id}:${v.llegada_rechazo_en}`))) continue
      const hecho = await cancelarSinCosto(v, 'sistema: sin resolver a tiempo', 'Identidad sin resolver a tiempo', `⏱️ <b>Pasaron ${CIERRE_MIN} minutos y no pudimos resolverlo.</b>\n\nPuedes retirarte. La visita se canceló y el equipo de Compaz te contactará.`, false, ahora)
      if (!hecho) continue
      await registrarEvento({ entidad: 'cliente', entidadId: v.usuario_id, tipo: 'llegada_registrada', actor: 'sistema', datos: { accion: 'identidad_sin_resolver', visita_id: v.id } })
      await alertaAdmin('urgente', `⏱️ <b>Visita cancelada sin resolver</b>\n\nPasaron ${CIERRE_MIN} minutos sin decidir sobre la identidad de <b>${esc(nombreCmp)}</b> con <b>${esc(nombreCli)}</b>. La visita se canceló sin costo para el cliente y el compita NO está bloqueado: revisa el caso.`,
        { critica: true, sinTarea: true, categoria: 'llegada_identidad_sin_resolver', entidad: { tipo: 'compita', id: v.compita_id, nombre: nombreCmp } })
      r.cierres++
    } else if (min >= ESCALADA_MIN) {
      if (!(await reclamarUnaVez(`identidad_escalada:${v.id}:${v.llegada_rechazo_en}`))) continue
      await alertaAdmin('urgente', `🛑 <b>Sigue detenida (${Math.floor(min)} min)</b>\n\n<b>${esc(nombreCmp)}</b> espera afuera de la casa de <b>${esc(nombreCli)}</b> y nadie ha decidido sobre su identidad. Si no se resuelve, a los ${CIERRE_MIN} minutos la visita se cancela sin costo para el cliente. Abre la Bandeja y decide.`,
        { critica: true, sinTarea: true, categoria: 'llegada_identidad_escalada', entidad: { tipo: 'visita', id: v.id, nombre: `${nombreCmp} / ${nombreCli}` } })
      r.alertas++
    }
  }
  return r
}
