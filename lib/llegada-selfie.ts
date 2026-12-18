// Selfie de llegada por enlace web (decidido 2026-12-17). Al llegar, el compita recibe por Telegram un enlace de un solo uso: se abre la cámara frontal EN VIVO
// (no se puede subir una foto vieja de la galería) y se toma una selfie con la fachada detrás. El cliente la compara con la foto de perfil del compita y con su
// casa, y puede responder «no es mi compita», «no es mi casa» o «no se ve bien». Aquí viven el enlace y esas respuestas; la foto se guarda con registrarLlegada.
import { randomBytes } from 'crypto'
import { createAdminSupabase } from '@/lib/supabase-server'
import { baseUrl } from '@/lib/site'
import { registrarEvento } from '@/lib/eventos'
import { sendTelegramMessage, makeInlineKeyboard } from '@/lib/telegram'
import { alertaAdmin } from '@/lib/alertas-admin'
import { esc } from '@/lib/html'
import { tecladoLlegada } from '@/lib/llegada'

export const SELFIE_VIGENCIA_MIN = 20
export type RechazoLlegada = 'no_compita' | 'no_casa' | 'no_se_ve'
export const RECHAZOS_LLEGADA: readonly RechazoLlegada[] = ['no_compita', 'no_casa', 'no_se_ve']

/** Crea el enlace de un solo uso para la selfie de esta visita (los anteriores sin usar dejan de valer). */
export async function crearEnlaceSelfie(visitaId: string, compitaId: string, ahora: Date = new Date()): Promise<string | null> {
  const admin = createAdminSupabase()
  await admin.from('llegada_tokens').update({ usado: true }).eq('visita_id', visitaId).eq('usado', false)
  const token = randomBytes(24).toString('hex')
  const { error } = await admin.from('llegada_tokens').insert({
    token, visita_id: visitaId, compita_id: compitaId, usado: false, expires_at: new Date(ahora.getTime() + SELFIE_VIGENCIA_MIN * 60_000).toISOString(),
  })
  if (error) { console.error('[selfie] no se pudo crear el enlace:', error.message); return null }
  return `${baseUrl()}/llegada/${token}`
}

export type DatosSelfie = { visitaId: string; compitaId: string; compitaNombre: string; clienteNombre: string }

/** El enlace sirve si no se usó, no venció y la visita sigue esperando al compita. */
export async function validarEnlaceSelfie(token: string, ahora: Date = new Date()): Promise<DatosSelfie | null> {
  if (!/^[0-9a-f]{48}$/.test(token)) return null
  const admin = createAdminSupabase()
  const { data } = await admin.from('llegada_tokens').select('visita_id, compita_id, expires_at, usado').eq('token', token).maybeSingle()
  const t = data as { visita_id: string; compita_id: string; expires_at: string; usado: boolean } | null
  if (!t || t.usado || new Date(t.expires_at).getTime() <= ahora.getTime()) return null
  const { data: v } = await admin.from('visitas').select('id, estado, compita:compitas(nombre), usuario:usuarios(nombre)').eq('id', t.visita_id).eq('compita_id', t.compita_id).eq('estado', 'programada').maybeSingle()
  const f = v as { id: string; compita: { nombre: string } | null; usuario: { nombre: string } | null } | null
  if (!f) return null
  return { visitaId: f.id, compitaId: t.compita_id, compitaNombre: f.compita?.nombre ?? '', clienteNombre: f.usuario?.nombre ?? '' }
}

/** Gasta el enlace de forma atómica (solo una subida lo consigue). Si la foto no se pudo guardar, se devuelve con liberarEnlaceSelfie. */
export async function gastarEnlaceSelfie(token: string, ahora: Date = new Date()): Promise<{ visitaId: string; compitaId: string } | null> {
  if (!/^[0-9a-f]{48}$/.test(token)) return null
  const { data } = await createAdminSupabase().from('llegada_tokens').update({ usado: true }).eq('token', token).eq('usado', false).gt('expires_at', ahora.toISOString()).select('visita_id, compita_id').maybeSingle()
  const t = data as { visita_id: string; compita_id: string } | null
  return t ? { visitaId: t.visita_id, compitaId: t.compita_id } : null
}
export async function liberarEnlaceSelfie(token: string): Promise<void> {
  await createAdminSupabase().from('llegada_tokens').update({ usado: false }).eq('token', token)
}

/** Botón de Telegram que abre la cámara. El mensaje explica qué debe verse en la foto. */
export const tecladoSelfie = (enlace: string) => makeInlineKeyboard([[{ text: '📸 Tomar mi selfie', url: enlace }]])
export const TEXTO_PEDIR_SELFIE =
  `📸 <b>Para avisar que llegaste, tómate una selfie</b>\n\nToca el botón y sácate la foto con la cámara frontal, con la fachada detrás. Que se vean tu cara y la puerta o la entrada del edificio. Así tu cliente confirma que eres tú y que llegaste a su dirección.\n\nLa foto solo la ve la familia y se borra a los 90 días.`

type VisitaVerificable = { id: string; usuario_id: string; compita_id: string; estado: string; llegada_en: string | null; llegada_rechazo: string | null }

/** El cliente dice que la selfie no corresponde (la persona, la casa) o que no se ve. Registra, avisa al compita y, si es la persona, al equipo con urgencia. */
export async function rechazarLlegada(visitaId: string, clienteId: string, motivo: RechazoLlegada, ahora: Date = new Date()): Promise<{ ok: true } | { ok: false; motivo: 'no_aplica' | 'ya_respondido' }> {
  const admin = createAdminSupabase()
  const { data } = await admin.from('visitas').select('id, usuario_id, compita_id, estado, llegada_en, llegada_rechazo').eq('id', visitaId).eq('usuario_id', clienteId).in('estado', ['programada', 'confirmando_inicio']).maybeSingle()
  const v = data as VisitaVerificable | null
  if (!v || !v.llegada_en) return { ok: false, motivo: 'no_aplica' }
  if (v.llegada_rechazo === motivo) return { ok: false, motivo: 'ya_respondido' }
  const { data: act } = await admin.from('visitas').update({ llegada_rechazo: motivo, llegada_rechazo_en: ahora.toISOString() }).eq('id', v.id).in('estado', ['programada', 'confirmando_inicio']).select('id').maybeSingle()
  if (!act) return { ok: false, motivo: 'no_aplica' }
  await registrarEvento({ entidad: 'visita', entidadId: v.id, tipo: 'llegada_registrada', actor: `cliente:${clienteId}`, datos: { accion: 'rechazo_selfie', motivo } })

  const [{ data: cmp }, { data: cli }] = await Promise.all([
    admin.from('compitas').select('nombre, telegram_chat_id').eq('id', v.compita_id).maybeSingle(), admin.from('usuarios').select('nombre').eq('id', v.usuario_id).maybeSingle(),
  ])
  const c = cmp as { nombre: string; telegram_chat_id: string | null } | null
  const nombreCmp = c?.nombre ?? 'El compita'; const nombreCli = (cli as { nombre: string } | null)?.nombre ?? 'el cliente'
  let texto: string; let teclado: ReturnType<typeof tecladoSelfie> | undefined
  if (motivo === 'no_compita') {
    texto = `🛑 <b>El cliente dice que no eres la persona de tu perfil.</b>\n\nNo entres. Espera afuera: el equipo de Compaz te contactará en unos minutos.`
    await alertaAdmin('urgente', `🛑 <b>El cliente dice que no es su compita</b>\n\n<b>${esc(nombreCli)}</b> comparó la selfie de llegada de <b>${esc(nombreCmp)}</b> con su perfil y respondió que NO es la persona. El compita espera afuera y la visita no puede empezar. Contacta a los dos ahora.`,
      { critica: true, sinTarea: false, categoria: 'llegada_no_es_compita', entidad: { tipo: 'visita', id: v.id, nombre: `${nombreCmp} / ${nombreCli}` } })
  } else if (motivo === 'no_casa') {
    texto = `📍 <b>El cliente dice que esa no es su casa.</b>\n\nRevisa la dirección de la visita. Si estás en otro lugar, ve a la dirección correcta y avísale por el chat.`
    await alertaAdmin('actividad', `📍 <b>El cliente dice que esa no es su casa</b>\n\n<b>${esc(nombreCli)}</b> no reconoció la fachada de la selfie de <b>${esc(nombreCmp)}</b>. Probablemente una dirección equivocada.`, { categoria: 'llegada_no_es_casa', entidad: { tipo: 'visita', id: v.id, nombre: `${nombreCmp} / ${nombreCli}` } })
  } else {
    const enlace = await crearEnlaceSelfie(v.id, v.compita_id, ahora)
    texto = `📸 <b>El cliente no logró ver bien tu foto.</b>\n\nTómala de nuevo con buena luz: tu cara y la fachada detrás.`
    if (enlace) teclado = tecladoSelfie(enlace)
  }
  if (c?.telegram_chat_id) { try { await sendTelegramMessage(c.telegram_chat_id, texto, teclado) } catch (e) { console.error('[selfie] Telegram al compita:', e) } }
  return { ok: true }
}

/** Mientras el cliente diga «no es mi compita» o pida otra foto, la visita no empieza (ni el compita ni el cron la inician). */
export const BLOQUEA_INICIO: readonly string[] = ['no_compita', 'no_se_ve']
export const bloqueaInicio = (rechazo: string | null | undefined): boolean => !!rechazo && BLOQUEA_INICIO.includes(rechazo)

/** Tras guardar la selfie: el compita sigue en Telegram con su teclado de llegada (iniciar, nadie abre, seguridad, reagendar). */
export async function seguirEnTelegram(compitaId: string, visitaId: string): Promise<void> {
  const admin = createAdminSupabase()
  const { data } = await admin.from('compitas').select('telegram_chat_id').eq('id', compitaId).maybeSingle()
  const chat = (data as { telegram_chat_id: string | null } | null)?.telegram_chat_id
  if (!chat) return
  await admin.from('telegram_estados').upsert(
    { chat_id: `conf:${chat}`, pendiente_accion: `iniciar:${visitaId}`, pendiente_expira: new Date(Date.now() + 300_000).toISOString(), registro_pendiente: false }, { onConflict: 'chat_id' })
  try { await sendTelegramMessage(chat, `✅ <b>Llegada registrada.</b> La familia ya sabe que estás ahí.\n\n¿Qué pasó?`, tecladoLlegada(visitaId)) } catch (e) { console.error('[selfie] Telegram al compita:', e) }
}
