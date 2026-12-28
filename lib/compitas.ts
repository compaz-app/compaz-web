// ══════════════════════════════════════════════════════════════════════════════
// Compaz — Lógica de negocio para compitas
// ══════════════════════════════════════════════════════════════════════════════
import { documentosFaltantes, type Revision } from '@/lib/revision-parte'
import { getAjuste } from '@/lib/ajustes'
import { perfilCompleto, tieneHorasMinimas, PERFIL_MINIMO } from '@/lib/compita-perfil'
import { createAdminSupabase } from '@/lib/supabase-server'
import type { Compita } from '@/types'
import { escLike } from '@/lib/html'
import { acuerdoAlDia } from '@/lib/contratos'

// Campos públicos seguros para mostrar a clientes
// telegram_chat_id excluido intencionalmente — es dato personal del trabajador
const PUBLIC_FIELDS =
  'id, nombre, zona, estado, verificado, foto_url, descripcion, servicios, youtube_url, visitas_realizadas, horarios_disponibles, created_at, es_demo' as const

/** Las columnas del acuerdo del compita solo sirven para decidir si aparece: no salen hacia el cliente. */
const COLUMNAS_ACUERDO = ', acuerdo_exento, acuerdo_version'
function sinAcuerdo<T extends object>(c: T): T {
  const { acuerdo_exento: _e, acuerdo_version: _v, ...resto } = c as T & { acuerdo_exento?: unknown; acuerdo_version?: unknown }
  return resto as T
}

/**
 * Compitas visibles en el marketplace y en el mapa.
 * Activas y verificadas con Telegram, MÁS las demos activas y verificadas.
 */
/** ¿Se enseñan a los clientes los perfiles de demostración? Apagado por defecto. Si no se puede leer el ajuste, se ocultan (nunca se enseña un perfil falso por error). */
export async function mostrarDemos(): Promise<boolean> {
  try { return Number(await getAjuste('mostrar_demos')) === 1 } catch { return false }
}

export async function getCompitasActivas(): Promise<Compita[]> {
  const supabase = createAdminSupabase()
  const { data, error } = await supabase
    .from('compitas')
    .select(PUBLIC_FIELDS + COLUMNAS_ACUERDO)
    .eq('estado', 'activo')
    .eq('verificado', true)
    .or('telegram_chat_id.not.is.null,es_demo.eq.true')
    .not('cmc_permite', 'is', false) // el CMC retiró el permiso (NULL = no gestionada: visible)
    .order('visitas_realizadas', { ascending: false })

  if (error) throw new Error(error.message)
  // Sin al menos 2 horas libres por semana no hay nada que ofrecer al cliente: no aparece (los de demostración quedan exentos).
  // Sin el acuerdo aceptado (versión vigente) tampoco aparece, ni siquiera una demostración.
  const demos = await mostrarDemos()
  return ((data ?? []) as unknown as Compita[]).filter((c) => acuerdoAlDia(c as never) && (c.es_demo ? demos : tieneHorasMinimas(c.horarios_disponibles))).map(sinAcuerdo)
}

/**
 * Todas los compitas para el panel admin, con todos los campos.
 */
export async function getCompitasAdmin(): Promise<Compita[]> {
  const supabase = createAdminSupabase()
  const { data, error } = await supabase
    .from('compitas')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return (data ?? []) as Compita[]
}

/**
 * Perfil público de un compita por id.
 */
export async function getCompitaById(id: string): Promise<Compita | null> {
  const supabase = createAdminSupabase()
  const { data, error } = await supabase
    .from('compitas')
    .select(PUBLIC_FIELDS + COLUMNAS_ACUERDO)
    .eq('id', id)
    .eq('estado', 'activo')
    .eq('verificado', true)
    .not('cmc_permite', 'is', false)
    .single()

  if (error || !data) return null
  if ((data as unknown as Compita).es_demo && !(await mostrarDemos())) return null // un perfil de demostración no se enseña a los clientes
  // Sin el acuerdo aceptado (versión vigente) el perfil tampoco se muestra.
  if (!acuerdoAlDia(data as never)) return null
  return sinAcuerdo(data as unknown as Compita)
}

/** El CMC no permite activar a este Compita (no habilitada, pausada, suspendida, de baja o sin aceptar nuevos). */
export class CompitaNoPermitidaPorCmc extends Error {
  constructor(public estadoCmc: string | null) {
    super(`El CMC no permite activar a este Compita${estadoCmc ? ` (${estadoCmc})` : ''}. Cámbialo primero en el CMC.`)
    this.name = 'CompitaNoPermitidaPorCmc'
  }
}

/** Lanza CompitaNoPermitidaPorCmc si cmc_permite = false. NULL (Compitas anteriores al CMC) pasa. */
export async function exigirPermisoCmc(id: string): Promise<void> {
  const { data, error } = await createAdminSupabase().from('compitas').select('cmc_permite, cmc_estado').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (data?.cmc_permite === false) throw new CompitaNoPermitidaPorCmc(data.cmc_estado ?? null)
}

/** El compita todavía no llenó su perfil público (descripción y al menos un servicio): no se puede verificar ni activar. */
export class PerfilIncompleto extends Error {
  constructor() {
    super(`Este compita todavía no llenó su perfil público (${PERFIL_MINIMO}). Pídele que lo complete (enlace del correo o /perfil en Telegram) o complétalo tú con Editar perfil.`)
    this.name = 'PerfilIncompleto'
  }
}

/** Lanza PerfilIncompleto si al compita le falta lo mínimo del perfil público. Las familias eligen por ese perfil. */
export async function exigirPerfil(id: string): Promise<void> {
  const { data, error } = await createAdminSupabase().from('compitas').select('descripcion, servicios, horarios_disponibles').eq('id', id).maybeSingle()
  if (error) throw new Error(error.message)
  if (!perfilCompleto(data as { descripcion: string | null; servicios: string[] | null; horarios_disponibles: { dia: string; inicio: string; fin: string }[] | null } | null)) throw new PerfilIncompleto()
}

export const MOTIVO_RECHAZO_MIN = 10
export const MOTIVO_RECHAZO_MAX = 500

/** El equipo decide no admitir a un compita. Queda inactivo y sin verificar, con el motivo, quién y cuándo. Solo a quien aún no está verificado:
 * a un compita verificado con familias se le quita la verificación o se le desactiva (no se rechaza). */
export async function rechazarCompita(id: string, motivo: string, actorCorreo: string): Promise<{ ok: true } | { ok: false; error: string; status: number }> {
  const m = motivo.trim()
  if (m.length < MOTIVO_RECHAZO_MIN) return { ok: false, status: 400, error: `Escribe el motivo del rechazo (al menos ${MOTIVO_RECHAZO_MIN} letras): es lo que se guarda como respaldo.` }
  if (m.length > MOTIVO_RECHAZO_MAX) return { ok: false, status: 400, error: `El motivo es muy largo (máximo ${MOTIVO_RECHAZO_MAX} letras).` }
  const db = createAdminSupabase()
  const { data: c, error: e1 } = await db.from('compitas').select('estado, verificado').eq('id', id).maybeSingle()
  if (e1) throw new Error(e1.message)
  if (!c) return { ok: false, status: 404, error: 'No se encontró al compita.' }
  if (c.estado === 'bloqueado') return { ok: false, status: 409, error: 'Este compita está bloqueado: no se rechaza, se desbloquea primero si corresponde.' }
  if (c.verificado) return { ok: false, status: 409, error: 'Este compita ya está verificado: para retirarlo usa «Quitar verificación» o «Desactivar». Rechazar es solo para quien aún no fue aprobado.' }
  const { error } = await db.from('compitas').update({ estado: 'inactivo', verificado: false, rechazo_motivo: m, rechazado_en: new Date().toISOString(), rechazado_por: actorCorreo }).eq('id', id)
  if (error) throw new Error(error.message)
  return { ok: true }
}

/** ¿Este correo o teléfono es de alguien que el equipo ya rechazó? */
export async function esPostulanteRechazado(email: string | null | undefined, telefono: string | null | undefined): Promise<boolean> {
  const db = createAdminSupabase()
  for (const [columna, valor] of [['email', email?.trim().toLowerCase()], ['telefono', telefono]] as const) {
    if (!valor) continue
    const { data } = await db.from('compitas').select('id').eq(columna, valor).not('rechazado_en', 'is', null).limit(1)
    if (data?.length) return true
  }
  return false
}

/** Sin su verificación (cédula, antecedentes, referencias y declaración) un compita NUEVO no se verifica (decidido 2026-12-18). */
export class VerificacionPendiente extends Error {
  constructor(mensaje?: string) {
    super(mensaje ?? 'Este compita todavía no completó su verificación (cédula, antecedentes, referencias y declaración). Debe terminar la planilla de inscripción antes de verificarlo.')
    this.name = 'VerificacionPendiente'
  }
}

/**
 * Lanza VerificacionPendiente si el compita no tiene verificación, o si la cédula o los antecedentes no están aprobados (2026-12-19).
 * Uno ya verificado se deja como está.
 */
export async function exigirVerificacion(id: string): Promise<void> {
  const db = createAdminSupabase()
  const { data: c } = await db.from('compitas').select('verificado').eq('id', id).maybeSingle()
  if (c?.verificado === true) return // ya verificado: no se le quita nada
  const { data: v } = await db.from('compita_verificacion').select('compita_id, revision').eq('compita_id', id).maybeSingle()
  if (!v) throw new VerificacionPendiente()
  const faltan = documentosFaltantes((v.revision ?? {}) as Revision)
  if (faltan.length > 0) {
    const nombres = faltan.map((d) => (d === 'cedula' ? 'la cédula' : 'los antecedentes penales')).join(' y ')
    throw new VerificacionPendiente(`Falta aprobar ${nombres} en «Verificación de identidad» antes de verificar a este compita.`)
  }
}

/**
 * ¿Hay ya un perfil creado desde el CMC (con código COM-) con este email?
 * Las altas manuales (invitación por enlace, registro desde el panel) no deben duplicarlo.
 */
export async function existePerfilCmcConEmail(email: string | null | undefined): Promise<boolean> {
  const e = String(email ?? '').trim()
  if (!e) return false
  const { data, error } = await createAdminSupabase()
    .from('compitas').select('id').ilike('email', escLike(e)).not('codigo', 'is', null).limit(1)
  if (error) throw new Error(error.message)
  return (data ?? []).length > 0
}

/**
 * Verifica un compita (la hace aparecer en el mapa). Exige el permiso del CMC y el perfil público lleno.
 */
export async function verificarCompita(id: string): Promise<void> {
  await exigirPermisoCmc(id)
  await exigirPerfil(id)
  await exigirVerificacion(id)
  const supabase = createAdminSupabase()
  const { error } = await supabase
    .from('compitas')
    .update({ verificado: true, estado: 'activo', rechazo_motivo: null, rechazado_en: null, rechazado_por: null })
    .eq('id', id)
    .neq('estado', 'bloqueado') // verificar nunca desbloquea

  if (error) throw new Error(error.message)
}

/**
 * Desactiva un compita (la quita del mapa).
 */
export async function desactivarCompita(id: string): Promise<void> {
  const supabase = createAdminSupabase()
  const { error } = await supabase
    .from('compitas')
    .update({ estado: 'inactivo', verificado: false })
    .eq('id', id)

  if (error) throw new Error(error.message)
}

/**
 * Reactiva un compita previamente desactivada. Exige el permiso del CMC y el perfil público lleno.
 */
export async function reactivarCompita(id: string): Promise<void> {
  await exigirPermisoCmc(id)
  await exigirPerfil(id)
  const supabase = createAdminSupabase()
  const { error } = await supabase
    .from('compitas')
    .update({ estado: 'activo' })
    .eq('id', id)
    .neq('estado', 'bloqueado')

  if (error) throw new Error(error.message)
}

export async function bloquearCompita(id: string): Promise<void> {
  const supabase = createAdminSupabase()
  // Bloqueo efectivo: sale del marketplace, pierde el vínculo de Telegram y se desasigna de sus clientes.
  const { error } = await supabase
    .from('compitas')
    .update({ estado: 'bloqueado', verificado: false, telegram_chat_id: null })
    .eq('id', id)
  if (error) throw new Error(error.message)
  await supabase.from('compita_edit_tokens').delete().eq('compita_id', id) // su enlace de edición de perfil deja de valer
  const { error: eU } = await supabase.from('usuarios').update({ compita_id: null }).eq('compita_id', id)
  if (eU) throw new Error(eU.message)
}

export async function desbloquearCompita(id: string): Promise<void> {
  const supabase = createAdminSupabase()
  const { error } = await supabase
    .from('compitas')
    .update({ estado: 'inactivo' })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function contarVisitasCompita(id: string): Promise<number> {
  const supabase = createAdminSupabase()
  const { count } = await supabase.from('visitas').select('id', { count: 'exact', head: true }).eq('compita_id', id)
  return count ?? 0
}

export async function eliminarCompita(id: string, force = false): Promise<void> {
  const supabase = createAdminSupabase()

  // Si no es force, bloquear si tiene visitas
  if (!force) {
    const visitas = await contarVisitasCompita(id)
    if (visitas > 0) {
      const err = new Error(`TIENE_VISITAS:${visitas}`) as Error & { visitas: number }
      err.visitas = visitas
      throw err
    }
  }

  // Desasignar compita de clientes que la tengan asignada
  const { error: eUsuarios } = await supabase.from('usuarios').update({ compita_id: null }).eq('compita_id', id)
  if (eUsuarios) throw new Error(`usuarios: ${eUsuarios.message}`)

  // Eliminar mensajes de visitas del compita
  const { data: visitasData } = await supabase.from('visitas').select('id').eq('compita_id', id)
  if (visitasData?.length) {
    const visitaIds = visitasData.map((v) => v.id)
    const { error: eMensajes } = await supabase.from('mensajes').delete().in('visit_id', visitaIds)
    if (eMensajes) throw new Error(`mensajes: ${eMensajes.message}`)
  }

  // Eliminar visitas del compita
  const { error: eVisitas } = await supabase.from('visitas').delete().eq('compita_id', id)
  if (eVisitas) throw new Error(`visitas: ${eVisitas.message}`)

  // Eliminar solicitudes del compita
  const { error: eSolicitudes } = await supabase.from('solicitudes').delete().eq('compita_id', id)
  if (eSolicitudes) throw new Error(`solicitudes: ${eSolicitudes.message}`)

  // Eliminar action_tokens relacionados
  const { error: eTokens } = await supabase.from('action_tokens').delete().eq('compita_id', id)
  if (eTokens) throw new Error(`action_tokens: ${eTokens.message}`)

  // Eliminar tokens de edición de perfil (tabla puede no existir aún — ignorar error)
  await supabase.from('compita_edit_tokens').delete().eq('compita_id', id)

  // Eliminar estado de Telegram si existe
  // telegram_estados usa chat_id como PK, no compita_id — limpiar por telegram_chat_id
  const { data: compita } = await supabase.from('compitas').select('telegram_chat_id').eq('id', id).single()
  if (compita?.telegram_chat_id) {
    await supabase.from('telegram_estados').delete().eq('chat_id', compita.telegram_chat_id)
  }

  const { error } = await supabase.from('compitas').delete().eq('id', id)
  if (error) throw new Error(`compitas: ${error.message}`)
}

export type CamposEditablesCompita = {
  nombre?: string
  zona?: string
  descripcion?: string
  servicios?: string[]
  youtube_url?: string | null
  foto_url?: string | null
  horarios_disponibles?: { dia: string; inicio: string; fin: string }[]
  intereses_futuros?: string[]
}

/**
 * Actualiza campos editables del perfil de un compita.
 * Solo admin puede llamar esto (verificado en la ruta API).
 */
export const CAMPOS_EDITABLES_COMPITA = [
  'nombre', 'zona', 'descripcion', 'servicios', 'youtube_url', 'foto_url', 'horarios_disponibles', 'intereses_futuros',
] as const

export async function actualizarCompita(id: string, campos: CamposEditablesCompita): Promise<Compita> {
  const supabase = createAdminSupabase()
  // Whitelist en runtime: el tipo TS no protege contra un body con { verificado: true, ... }
  const limpio = Object.fromEntries(
    Object.entries(campos).filter(([k, v]) => (CAMPOS_EDITABLES_COMPITA as readonly string[]).includes(k) && v !== undefined),
  )
  if (Object.keys(limpio).length === 0) throw new Error('Sin campos válidos para actualizar')
  const { data, error } = await supabase
    .from('compitas')
    .update(limpio)
    .eq('id', id)
    .select('*')
    .single()

  if (error) throw new Error(error.message)
  return data as Compita
}

/**
 * Obtiene un compita por id sin restricciones de estado (solo admin).
 */
export async function getCompitaAdminById(id: string): Promise<Compita | null> {
  const supabase = createAdminSupabase()
  const { data, error } = await supabase
    .from('compitas')
    .select('*')
    .eq('id', id)
    .single()

  if (error) return null
  return data as Compita
}
