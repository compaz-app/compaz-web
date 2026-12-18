// POST /api/visita/confirmar-inicio — el cliente confirma que el compita llegó.
// Transiciona confirmando_inicio → en_curso y notifica al compita por Telegram.
import { anotarEventoChat } from '@/lib/chat-eventos'
import { getClienteActivo } from '@/lib/auth'
import { createAdminSupabase } from '@/lib/supabase-server'
import { sendTelegramMessage, avisarAdmin, TECLADO_DURANTE_VISITA } from '@/lib/telegram'
import { alertaAdmin } from '@/lib/alertas-admin'
import { esc } from '@/lib/html'
import { bloqueaInicio } from '@/lib/llegada-selfie'
import { ok, err, unauthorized } from '@/lib/api'
import type { Visita, Usuario } from '@/types'

export async function POST(req: Request) {
  const user = await getClienteActivo()
  if (!user) return unauthorized()

  const { visitaId } = await req.json() as { visitaId?: string }
  if (!visitaId) return err('visitaId requerido', 400)

  const admin = createAdminSupabase()
  const ahora = new Date().toISOString()

  // Si el cliente mismo dijo «no es mi compita», solo el equipo puede destrabar la visita.
  const { data: rech } = await admin.from('visitas').select('llegada_rechazo').eq('id', visitaId).eq('usuario_id', user.id).maybeSingle()
  if (bloqueaInicio((rech as { llegada_rechazo: string | null } | null)?.llegada_rechazo)) return err('Dijiste que no es tu compita, así que la visita está detenida. El equipo de Compaz ya fue avisado y te contactará.', 409)

  const { data: visita } = await admin
    .from('visitas')
    .update({ estado: 'en_curso', inicio: ahora })
    .eq('id', visitaId)
    .eq('usuario_id', user.id)
    .eq('estado', 'confirmando_inicio')
    .select('*, compita:compitas(id, nombre, telegram_chat_id), usuario:usuarios(*)')
    .maybeSingle() as { data: (Visita & { compita: { id: string; nombre: string; telegram_chat_id: string | null }; usuario: Usuario }) | null }

  if (!visita) return err('No hay visita pendiente de confirmación', 409)
  await anotarEventoChat(visitaId, 'Visita iniciada')

  const compita = visita.compita
  const usuario = visita.usuario

  // Avisar al compita: ¡el cliente confirmó, arranca!
  if (compita.telegram_chat_id) {
    const perfilLineas: string[] = []
    if (usuario.familiar_nombre) perfilLineas.push(`<b>Nombre:</b> ${esc(usuario.familiar_nombre)}`)
    if (usuario.familiar_edad) perfilLineas.push(`<b>Edad:</b> ${esc(String(usuario.familiar_edad))} años`)
    if (usuario.familiar_condicion) perfilLineas.push(`<b>Condición:</b> ${esc(usuario.familiar_condicion)}`)
    if (usuario.familiar_notas) perfilLineas.push(`<b>Notas:</b> ${esc(usuario.familiar_notas)}`)
    const perfilTexto = perfilLineas.length > 0 ? `\n\n👤 <b>Perfil del familiar:</b>\n${perfilLineas.join('\n')}` : ''

    try {
      await sendTelegramMessage(
        compita.telegram_chat_id,
        `✅ <b>¡${esc(usuario.nombre)} confirmó tu llegada!</b>\n\nLa visita está activa.${perfilTexto}\n\n📸 Puedes mandar fotos y mensajes desde aquí — la familia los verá en tiempo real.\n\nCuando termines, toca el botón 🔴 de tu teclado. 👇`,
        TECLADO_DURANTE_VISITA,
      )
    } catch (e) { console.error('[confirmar-inicio] Telegram compita:', e) }
  }

  // Sin correo: el cliente acaba de confirmar él mismo y el portal ya lo muestra. El correo «llegó con tu familiar» sale solo cuando la visita arranca sin que él actúe (cron aviso-inicio-visita).

  const horaInicio = new Date(ahora).toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Caracas', hour12: true })
  await alertaAdmin('actividad', `▶️ <b>Visita iniciada</b>\n\n<b>Compita:</b> ${esc(compita.nombre)}\n<b>Cliente:</b> ${esc(usuario.nombre)}\n<b>Hora:</b> ${horaInicio}`)

  return ok({ iniciada: true })
}
