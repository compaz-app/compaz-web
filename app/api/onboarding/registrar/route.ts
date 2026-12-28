import { NextRequest } from 'next/server'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { isAdminEmail } from '@/lib/auth'
import { ok, err, serverError } from '@/lib/api'
import { sendBienvenidaCompita } from '@/lib/resend'
import { validarPerfil, revisarCorreo } from '@/lib/validar'
import { avisarAdmin } from '@/lib/telegram'
import { alertaAdmin } from '@/lib/alertas-admin'
import { normalizarTelefono } from '@/lib/captacion'
import { esc } from '@/lib/html'
import { generarTokenPerfil } from '@/lib/compita-tokens'
import { existePerfilCmcConEmail, esPostulanteRechazado } from '@/lib/compitas'
import { leerInvitacion, completarPerfilCmc } from '@/lib/inscripcion-cmc'
import { validarVerificacion, carpetaPendiente, existeCedula, guardarVerificacion } from '@/lib/verificacion-compita'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return err('Solicitud inválida')
  const { token, email, habilidades } = body as { token?: string; email?: string; habilidades?: string }

  // Si el llamante es admin, se salta el token
  const supabase = await createServerSupabase()
  const { data: { user } } = await supabase.auth.getUser()
  const esAdmin = isAdminEmail(user?.email ?? '')

  const faltantes: string[] = []
  if (!esAdmin && !token) faltantes.push('token de invitación')
  if (!body.nombre) faltantes.push('nombre')
  if (!body.zona) faltantes.push('zona de cobertura')
  if (!body.descripcion) faltantes.push('descripción')
  if (!Array.isArray(body.servicios) || !body.servicios.length) faltantes.push('al menos un servicio')
  if (faltantes.length) return err(`Faltan campos requeridos: ${faltantes.join(', ')}`)
  if (email) { const rev = revisarCorreo(email); if (!rev.ok) return err(rev.error) }
  // El teléfono es obligatorio en el formulario (lo usa el equipo para escribirle por WhatsApp). El administrador puede registrar sin él.
  const telefono = typeof body.telefono === 'string' && body.telefono.trim() ? normalizarTelefono(body.telefono) : null
  if (typeof body.telefono === 'string' && body.telefono.trim() && !telefono) return err('Teléfono inválido. Escríbelo con código de país, por ejemplo +58 412 123 4567')
  if (!esAdmin && !telefono) return err('Falta el teléfono de WhatsApp')
  const v = validarPerfil(body, { permitirNombre: true, exigirHorarios: true })
  if (!v.ok) {
    await alertaAdmin('actividad', `⚠️ <b>Validación fallida en onboarding</b>\n\n<b>Nombre:</b> ${body.nombre ?? '—'}\n<b>Email:</b> ${email ?? '—'}\n<b>Error:</b> ${v.error}`)
    return err(v.error)
  }
  const { nombre, zona, descripcion, servicios, foto_url, youtube_url, horarios_disponibles, intereses_futuros } = v.datos
  const habil = typeof habilidades === 'string' ? habilidades.trim().slice(0, 500) : ''

  // Un Compita habilitada en el CMC ya tiene perfil: no crear otro (se comprueba antes de gastar el token)
  // Excepción: si la invitación es del propio compita del CMC, la planilla completa ese perfil (no crea otro).
  const invitacion = !esAdmin && token ? await leerInvitacion(token) : null
  const compitaCmcId = invitacion?.inv.compita_id ?? null
  if (!compitaCmcId && await existePerfilCmcConEmail(email)) {
    return err('Ya tienes un perfil en Compaz. Revisa tu correo: ahí están los pasos para conectar Telegram.', 409)
  }

  // Un compita que el equipo ya rechazó no crea un perfil nuevo: se reconoce por correo o teléfono y decide el equipo.
  if (!esAdmin && !compitaCmcId && await esPostulanteRechazado(email, telefono)) {
    await alertaAdmin('tarea', `⚠️ <b>${esc(nombre)}</b> volvió a inscribirse y ya había sido rechazado. Revisa su ficha en Personas, Compitas, Rechazados.`)
    return err('Ya tenemos una postulación tuya en Compaz. Si quieres que la revisemos otra vez, escríbenos a hola@micompaz.com.', 409)
  }

  // Verificación de identidad (cédula, antecedentes, redes, referencias, declaración). El administrador puede registrar sin ella.
  let verificacion: ReturnType<typeof validarVerificacion> | null = null
  if (!esAdmin) {
    verificacion = validarVerificacion(body as Record<string, unknown>, carpetaPendiente(token!))
    if (!verificacion.ok) return err(verificacion.error)
  }

  const admin = createAdminSupabase()

  if (!esAdmin) {
    const { data: tkn } = await admin
      .from('onboarding_tokens')
      .select('id, expires_at, usado')
      .eq('token', token!)
      .single()

    if (!tkn || tkn.usado || new Date(tkn.expires_at) < new Date()) {
      return err('Token inválido o expirado')
    }

    // Una cédula, una persona (se comprueba antes de gastar la invitación)
    if (verificacion?.ok && await existeCedula(verificacion.datos.cedula)) return err('Esa cédula ya está registrada en Compaz. Si crees que es un error, escríbenos a hola@micompaz.com.', 409)

    // Marcar como usado atómicamente antes de insertar (evita TOCTOU race condition)
    const { data: claimed } = await admin
      .from('onboarding_tokens')
      .update({ usado: true })
      .eq('id', tkn.id)
      .eq('usado', false)
      .select('id')
      .single()

    if (!claimed) return err('Token inválido o expirado')
  }

  let creada: { id: unknown } | null = null
  let error: { message?: string } | null = null
  if (compitaCmcId) {
    // Compita del CMC: se completa su perfil ya existente. Sigue inactivo hasta la aprobación final del equipo.
    const r = await completarPerfilCmc(compitaCmcId, { telefono, zona: zona ?? '', descripcion: (habil ? `${descripcion}\n\nHabilidades especiales: ${habil}` : descripcion) ?? '', servicios: servicios ?? [], foto_url: foto_url ?? null, horarios_disponibles: horarios_disponibles ?? [] })
    if (r.ok) creada = { id: compitaCmcId }; else error = { message: r.error }
  } else {
    const ins = await admin.from('compitas').insert({
    nombre,
    email: email || null,
    telefono,
    zona,
    descripcion: habil ? `${descripcion}\n\nHabilidades especiales: ${habil}` : descripcion,
    servicios,
    foto_url: foto_url ?? null,
    youtube_url: youtube_url ?? null,
    horarios_disponibles: horarios_disponibles ?? [],
    intereses_futuros: intereses_futuros ?? [],
    estado: 'activo',
    verificado: false,
    visitas_realizadas: 0,
    }).select('id').single()
    creada = ins.data; error = ins.error
  }

  if (error || !creada) {
    // Liberar el token: el compita no debe quedarse sin invitación por un fallo nuestro
    if (!esAdmin && token) await admin.from('onboarding_tokens').update({ usado: false }).eq('token', token)
    await alertaAdmin('tarea', `🚨 <b>Error en registro de onboarding</b>\n\n<b>Nombre:</b> ${nombre ?? '—'}\n<b>Email:</b> ${email ?? '—'}\n<b>Error DB:</b> ${error?.message ?? JSON.stringify(error)}`)
    return serverError(error ?? new Error('No se pudo crear el compita'))
  }

  if (verificacion?.ok) {
    const g = await guardarVerificacion(String(creada.id), verificacion.datos)
    if (!g.ok) {
      // Sin verificación no se deja el registro a medias: se borra y se libera la invitación para que pueda reintentar.
      // Un compita que vino del CMC no se borra: ya existía antes de la planilla.
      if (!compitaCmcId) await admin.from('compitas').delete().eq('id', creada.id)
      if (token) await admin.from('onboarding_tokens').update({ usado: false }).eq('token', token)
      await alertaAdmin('tarea', `🚨 <b>Error guardando la verificación del compita</b>\n\n<b>Nombre:</b> ${nombre ?? '—'}\n<b>Error DB:</b> ${g.error}`)
      return serverError(new Error(g.error))
    }
  }

  // Aviso al equipo (2026-12-19): una tarea en la Bandeja para revisar la planilla recién entregada. Sin Telegram, para no llenar el chat.
  // Si el aviso falla, no se cae el registro: el compita ya quedó guardado.
  if (verificacion?.ok) {
    try {
      const quien = String(nombre ?? 'Un compita').replace(/[&<>]/g, '')
      await alertaAdmin('tarea', `<b>${quien}</b> completó su planilla de inscripción${compitaCmcId ? ' (viene del CMC)' : ''}. Revísala en su ficha, en Verificación de identidad.`, {
        clave: `planilla_completada:${creada.id}`, categoria: 'verificacion', entidad: { tipo: 'compita', id: String(creada.id), nombre: String(nombre ?? '') },
      })
    } catch (e) { console.error('[onboarding] no se pudo avisar al equipo de la planilla completada:', e) }
  }

  // Email de bienvenida con instrucciones de Telegram
  if (email) {
    const botUsername = process.env.TELEGRAM_BOT_USERNAME ?? ''
    try {
      await sendBienvenidaCompita(email, nombre ?? '', botUsername)
    } catch (e) { console.error('Error enviando email bienvenida compita:', e) }
  }

  // Enlace de un solo uso para corregir los datos (por ejemplo un correo mal escrito) mientras no conecte Telegram.
  let editToken: string | null = null
  try { editToken = await generarTokenPerfil(String(creada.id)) } catch (e) { console.error('[onboarding] no se pudo crear el enlace de corrección:', e) }
  return ok({ edit_token: editToken })
}
