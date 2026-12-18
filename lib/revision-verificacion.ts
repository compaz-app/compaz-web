// Revisión de la verificación de un compita por partes (decidido 2026-12-19): la cédula puede estar bien y los antecedentes salir borrosos.
// Cada parte se aprueba o se marca «con problema» (con un motivo de una lista); si el problema es un documento, se le pide al compita solo ese documento.
// Verificar al compita exige cédula y antecedentes aprobados. Redes y referencias se marcan como revisadas pero no frenan.
import { randomBytes } from 'crypto'
import { createAdminSupabase } from '@/lib/supabase-server'
import { sendPedirDocumento } from '@/lib/resend'
import { sendTelegramMessage } from '@/lib/telegram'
import {
  DOCUMENTOS, MOTIVOS_IDS, NOTA_MAX, esDocumento, textoPedirDocumento,
  type DocumentoVerificacion, type EstadoParte, type MotivoRevision, type ParteVerificacion, type Revision,
} from '@/lib/revision-parte'
export * from '@/lib/revision-parte'

const VIGENCIA_DIAS = 7

/** Aprueba una parte, la marca con problema (con motivo) o la devuelve a pendiente (`estado: null`). */
export async function revisarParte(
  compitaId: string, parte: ParteVerificacion, estado: EstadoParte | null,
  extra: { motivo?: unknown; nota?: unknown }, actorCorreo: string,
): Promise<{ ok: true; revision: Revision } | { ok: false; status: number; error: string }> {
  if (estado === 'problema') {
    if (!esDocumento(parte)) return { ok: false, status: 400, error: 'Solo la cédula y los antecedentes se marcan con problema: para redes o referencias, déjalas pendientes.' }
    if (typeof extra.motivo !== 'string' || !(MOTIVOS_IDS as string[]).includes(extra.motivo)) return { ok: false, status: 400, error: 'Elige el motivo del problema.' }
  }
  const nota = typeof extra.nota === 'string' ? extra.nota.trim() : ''
  if (nota.length > NOTA_MAX) return { ok: false, status: 400, error: `La nota puede tener hasta ${NOTA_MAX} letras.` }

  const db = createAdminSupabase()
  const { data: v, error: e1 } = await db.from('compita_verificacion').select('revision').eq('compita_id', compitaId).maybeSingle()
  if (e1) throw new Error(e1.message)
  if (!v) return { ok: false, status: 404, error: 'Este compita no tiene verificación para revisar.' }

  const revision: Revision = { ...((v.revision ?? {}) as Revision) }
  if (estado === null) delete revision[parte]
  else {
    revision[parte] = {
      estado, por: actorCorreo, en: new Date().toISOString(),
      ...(estado === 'problema' ? { motivo: extra.motivo as MotivoRevision, ...(nota ? { nota } : {}) } : {}),
    }
  }
  const { error } = await db.from('compita_verificacion').update({ revision }).eq('compita_id', compitaId)
  if (error) throw new Error(error.message)
  return { ok: true, revision }
}

/** Crea el enlace de un solo uso (7 días) para subir de nuevo un documento. Anula los anteriores sin usar del mismo documento. */
export async function crearEnlaceReenvio(compitaId: string, documento: DocumentoVerificacion): Promise<string> {
  const db = createAdminSupabase()
  await db.from('reenvio_documento_tokens').update({ usado: true }).eq('compita_id', compitaId).eq('documento', documento).eq('usado', false)
  const token = randomBytes(20).toString('hex')
  const { error } = await db.from('reenvio_documento_tokens').insert({
    token, compita_id: compitaId, documento, usado: false, expires_at: new Date(Date.now() + VIGENCIA_DIAS * 86_400_000).toISOString(),
  })
  if (error) throw new Error(error.message)
  return `${process.env.NEXT_PUBLIC_SITE_URL}/documento?token=${token}`
}

export interface EnlaceReenvio { compita_id: string; documento: DocumentoVerificacion; nombre: string }
/** Datos del enlace si sigue vigente; null si no existe, ya se usó o venció. */
export async function leerEnlaceReenvio(token: string): Promise<EnlaceReenvio | null> {
  if (!token || token.length > 100) return null
  const db = createAdminSupabase()
  const { data } = await db.from('reenvio_documento_tokens').select('compita_id, documento, expires_at, usado').eq('token', token).maybeSingle()
  if (!data || data.usado || new Date(data.expires_at) < new Date()) return null
  const { data: c } = await db.from('compitas').select('nombre').eq('id', data.compita_id).maybeSingle()
  return { compita_id: data.compita_id, documento: data.documento as DocumentoVerificacion, nombre: String(c?.nombre ?? '') }
}

/** El compita subió el documento nuevo: se reemplaza la ruta, la parte vuelve a pendiente y el enlace se gasta. */
export async function reemplazarDocumento(token: string, enlace: EnlaceReenvio, ruta: string): Promise<void> {
  const db = createAdminSupabase()
  const { data: v, error: e1 } = await db.from('compita_verificacion').select('revision').eq('compita_id', enlace.compita_id).maybeSingle()
  if (e1) throw new Error(e1.message)
  if (!v) throw new Error('Sin verificación')
  const revision: Revision = { ...((v.revision ?? {}) as Revision) }
  delete revision[enlace.documento]
  const campo = enlace.documento === 'cedula' ? 'cedula_foto_ruta' : 'antecedentes_ruta'
  const { error } = await db.from('compita_verificacion').update({ [campo]: ruta, revision }).eq('compita_id', enlace.compita_id)
  if (error) throw new Error(error.message)
  await db.from('reenvio_documento_tokens').update({ usado: true }).eq('token', token)
}

/**
 * «Pedir otro documento»: exige que esa parte esté marcada con problema, crea el enlace y avisa por correo y por Telegram (lo que tenga).
 * Devuelve el enlace para que el equipo también pueda copiarlo y mandarlo por otro canal.
 */
export async function pedirDocumento(compitaId: string, documento: DocumentoVerificacion): Promise<
  { ok: true; enlace: string; correo: boolean; telegram: boolean } | { ok: false; status: number; error: string }
> {
  const db = createAdminSupabase()
  const { data: v } = await db.from('compita_verificacion').select('revision').eq('compita_id', compitaId).maybeSingle()
  if (!v) return { ok: false, status: 404, error: 'Este compita no tiene verificación.' }
  const rev = (v.revision ?? {}) as Revision
  const parte = rev[documento]
  if (parte?.estado !== 'problema') return { ok: false, status: 409, error: 'Primero marca este documento con problema y elige el motivo.' }
  const { data: c } = await db.from('compitas').select('nombre, email, telegram_chat_id').eq('id', compitaId).maybeSingle()
  if (!c) return { ok: false, status: 404, error: 'No se encontró al compita.' }

  const enlace = await crearEnlaceReenvio(compitaId, documento)
  const t = textoPedirDocumento({ nombre: String(c.nombre ?? ''), documento, motivo: parte.motivo, nota: parte.nota, rev })
  let correo = false, telegram = false
  if (c.email) { try { await sendPedirDocumento(String(c.email), t, enlace); correo = true } catch (e) { console.error('[pedir-documento] correo', e) } }
  if (c.telegram_chat_id) {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    try { await sendTelegramMessage(String(c.telegram_chat_id), `${esc(t.saludo)}\n\n${esc(t.detalle)}\n\n${esc(enlace)}\n\n${esc(t.cierre)}`); telegram = true } catch (e) { console.error('[pedir-documento] telegram', e) }
  }
  return { ok: true, enlace, correo, telegram }
}
