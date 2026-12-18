// Revisión de la verificación de un compita por partes (decidido 2026-12-19): la cédula puede estar bien y los antecedentes salir borrosos.
// Cada parte se aprueba o se marca «con problema» (con un motivo de una lista); si el problema es un documento, se le pide al compita solo ese documento.
// Verificar al compita exige cédula y antecedentes aprobados. Redes y referencias se marcan como revisadas pero no frenan.
import { createAdminSupabase } from '@/lib/supabase-server'
import { sendPedirDocumento } from '@/lib/resend'
import { sendTelegramMessage } from '@/lib/telegram'
import { generarTokenPerfil } from '@/lib/compita-tokens'
import { alertaAdmin } from '@/lib/alertas-admin'
import {
  DOCUMENTOS, MOTIVOS, NOTA_MAX, MENSAJE_MIN, MENSAJE_MAX, PIE_PEDIR_DOCUMENTO, esDocumento, motivoValido, nombreParte, textoPedirDocumento,
  type DocumentoVerificacion, type EstadoParte, type ParteVerificacion, type Revision,
} from '@/lib/revision-parte'
export * from '@/lib/revision-parte'

/** Aprueba una parte, la marca con problema (con motivo) o la devuelve a pendiente (`estado: null`). */
export async function revisarParte(
  compitaId: string, parte: ParteVerificacion, estado: EstadoParte | null,
  extra: { motivo?: unknown; nota?: unknown }, actorCorreo: string,
): Promise<{ ok: true; revision: Revision } | { ok: false; status: number; error: string }> {
  if (estado === 'problema' && !motivoValido(parte, extra.motivo)) return { ok: false, status: 400, error: 'Elige el motivo del problema.' }
  const nota = typeof extra.nota === 'string' ? extra.nota.trim() : ''
  if (nota.length > NOTA_MAX) return { ok: false, status: 400, error: `La nota puede tener hasta ${NOTA_MAX} letras.` }

  const db = createAdminSupabase()
  const { data: v, error: e1 } = await db.from('compita_verificacion').select('revision, redes, referencias').eq('compita_id', compitaId).maybeSingle()
  if (e1) throw new Error(e1.message)
  if (!v) return { ok: false, status: 404, error: 'Este compita no tiene verificación para revisar.' }
  // Una red o una referencia solo se revisa si el compita la puso.
  if (parte.startsWith('red_') && !((v.redes ?? {}) as Record<string, unknown>)[parte.slice(4)]) return { ok: false, status: 400, error: 'Este compita no puso esa red social.' }
  if (parte.startsWith('ref_') && Number(parte.slice(4)) > ((v.referencias ?? []) as unknown[]).length) return { ok: false, status: 400, error: 'Este compita no tiene esa referencia.' }

  const revision: Revision = { ...((v.revision ?? {}) as Revision) }
  if (estado === null) delete revision[parte]
  else {
    revision[parte] = {
      estado, por: actorCorreo, en: new Date().toISOString(),
      ...(estado === 'problema' ? { motivo: extra.motivo as string, ...(nota ? { nota } : {}) } : {}),
    }
  }
  const { error } = await db.from('compita_verificacion').update({ revision }).eq('compita_id', compitaId)
  if (error) throw new Error(error.message)
  return { ok: true, revision }
}

/** Documentos que el equipo marcó con problema: es lo que el compita ve arriba de «Mi perfil» para corregir. */
export async function documentosPorCorregir(compitaId: string): Promise<{ documento: DocumentoVerificacion; motivo: string; nota: string | null }[]> {
  const { data } = await createAdminSupabase().from('compita_verificacion').select('revision').eq('compita_id', compitaId).maybeSingle()
  const rev = ((data?.revision ?? {}) as Revision)
  return DOCUMENTOS.filter((d) => rev[d]?.estado === 'problema').map((d) => ({
    documento: d, motivo: rev[d]!.motivo ? (MOTIVOS as Record<string, { frase: string }>)[rev[d]!.motivo!]?.frase ?? MOTIVOS.otro.frase : MOTIVOS.otro.frase, nota: rev[d]!.nota ?? null,
  }))
}

/** Vista previa para el equipo antes de enviar: el mensaje que se propone (editable) y por dónde saldría. No envía nada. */
export async function previaPedirDocumento(compitaId: string, documento: DocumentoVerificacion): Promise<
  { ok: true; nombre: string; mensaje: string; pie: string; correo: boolean; telegram: boolean } | { ok: false; status: number; error: string }
> {
  const db = createAdminSupabase()
  const { data: v } = await db.from('compita_verificacion').select('revision').eq('compita_id', compitaId).maybeSingle()
  if (!v) return { ok: false, status: 404, error: 'Este compita no tiene verificación.' }
  const rev = (v.revision ?? {}) as Revision
  const parte = rev[documento]
  if (parte?.estado !== 'problema') return { ok: false, status: 409, error: 'Primero marca este documento con problema y elige el motivo.' }
  const { data: c } = await db.from('compitas').select('nombre, email, telegram_chat_id').eq('id', compitaId).maybeSingle()
  if (!c) return { ok: false, status: 404, error: 'No se encontró al compita.' }
  const nombre = String(c.nombre ?? '')
  return { ok: true, nombre, mensaje: textoPedirDocumento({ nombre, documento, motivo: parte.motivo, nota: parte.nota, rev }), pie: PIE_PEDIR_DOCUMENTO, correo: !!c.email, telegram: !!c.telegram_chat_id }
}

/**
 * «Enviar este mensaje»: el equipo ya vio y pudo editar el texto. Exige que el documento siga con problema, le crea al compita su enlace a «Mi perfil»
 * (el de siempre, 24 horas) y le manda el mensaje por Telegram y correo (lo que tenga). Devuelve el enlace para copiarlo y mandarlo por otro canal.
 */
export async function pedirDocumento(compitaId: string, documento: DocumentoVerificacion, mensajeEditado: unknown): Promise<
  { ok: true; enlace: string; correo: boolean; telegram: boolean } | { ok: false; status: number; error: string }
> {
  const previa = await previaPedirDocumento(compitaId, documento)
  if (!previa.ok) return previa
  const mensaje = (typeof mensajeEditado === 'string' ? mensajeEditado : previa.mensaje).replace(/\r\n/g, '\n').trim()
  if (mensaje.length < MENSAJE_MIN) return { ok: false, status: 400, error: `El mensaje es muy corto: escribe al menos ${MENSAJE_MIN} letras.` }
  if (mensaje.length > MENSAJE_MAX) return { ok: false, status: 400, error: `El mensaje es muy largo: máximo ${MENSAJE_MAX} letras.` }

  const db = createAdminSupabase()
  const { data: c } = await db.from('compitas').select('email, telegram_chat_id').eq('id', compitaId).maybeSingle()
  const enlace = `${process.env.NEXT_PUBLIC_SITE_URL}/compita/perfil?token=${await generarTokenPerfil(compitaId)}`
  let correo = false, telegram = false
  if (c?.email) { try { await sendPedirDocumento(String(c.email), { mensaje, pie: PIE_PEDIR_DOCUMENTO }, enlace); correo = true } catch (e) { console.error('[pedir-documento] correo', e) } }
  if (c?.telegram_chat_id) {
    const esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    try { await sendTelegramMessage(String(c.telegram_chat_id), `${esc(mensaje)}\n\n${esc(enlace)}\n\n${esc(PIE_PEDIR_DOCUMENTO)}`); telegram = true } catch (e) { console.error('[pedir-documento] telegram', e) }
  }
  return { ok: true, enlace, correo, telegram }
}

/**
 * El compita subió el documento nuevo desde «Mi perfil»: se reemplaza la ruta, esa parte vuelve a «pendiente» (lo ya aprobado se conserva)
 * y el equipo recibe una TAREA en la Bandeja para revisarlo.
 */
export async function recibirDocumento(compitaId: string, documento: DocumentoVerificacion, ruta: string): Promise<void> {
  const db = createAdminSupabase()
  const { data: v, error: e1 } = await db.from('compita_verificacion').select('revision').eq('compita_id', compitaId).maybeSingle()
  if (e1) throw new Error(e1.message)
  if (!v) throw new Error('Sin verificación')
  const revision: Revision = { ...((v.revision ?? {}) as Revision) }
  delete revision[documento]
  const campo = documento === 'cedula' ? 'cedula_foto_ruta' : 'antecedentes_ruta'
  const { error } = await db.from('compita_verificacion').update({ [campo]: ruta, revision }).eq('compita_id', compitaId)
  if (error) throw new Error(error.message)
  const { data: c } = await db.from('compitas').select('nombre').eq('id', compitaId).maybeSingle()
  const nombre = String(c?.nombre ?? 'Un compita')
  await alertaAdmin('tarea', `<b>${nombre.replace(/[&<>]/g, '')}</b> volvió a subir su documento (${nombreParte(documento).toLowerCase()}). Revísalo en su ficha, en Verificación de identidad.`, {
    clave: `documento_reenviado:${compitaId}:${documento}`, categoria: 'verificacion', entidad: { tipo: 'compita', id: compitaId, nombre },
  })
}
