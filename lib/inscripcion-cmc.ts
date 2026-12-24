// Compitas que vienen del CMC (decidido 2026-12-18): el CMC decide quién es habilitado; después la persona completa la planilla
// de inscripción (datos, cédula, antecedentes...) con una invitación que apunta a su perfil ya creado. Sin la planilla no se verifica.
import { randomBytes } from 'crypto'
import { createAdminSupabase } from '@/lib/supabase-server'
import { sendInvitacionPlanillaCmc } from '@/lib/resend'
import { DIAS_ENLACE_INSCRIPCION } from '@/lib/vigencia-planilla'

const VIGENCIA_DIAS = DIAS_ENLACE_INSCRIPCION

/** Lo que la planilla ya sabe del compita del CMC: se precarga para que solo corrija y complete lo que falta. */
export interface PrecargaCmc {
  nombre: string; email: string; telefono: string; zona: string; descripcion: string
  servicios: string[]; foto_url: string | null; horarios: { dia: string; inicio: string; fin: string }[]
}

export interface InvitacionLeida { id: string; expires_at: string; usado: boolean; compita_id: string | null }

/** Crea la invitación a la planilla para un compita que ya existe (alta del CMC). Devuelve el enlace. */
export async function crearInvitacionPlanillaCmc(compitaId: string, enviadoPor: string | null = null): Promise<string> {
  const token = randomBytes(20).toString('hex')
  const { error } = await createAdminSupabase().from('onboarding_tokens').insert({
    token, compita_id: compitaId, usado: false, enviado_por: enviadoPor, expires_at: new Date(Date.now() + VIGENCIA_DIAS * 86_400_000).toISOString(),
  })
  if (error) throw new Error(error.message)
  return `${process.env.NEXT_PUBLIC_SITE_URL}/onboarding?token=${token}`
}

/** Datos de la invitación y, si apunta a un compita del CMC, lo que ya se sabe de él para precargar el formulario. */
export async function leerInvitacion(token: string): Promise<{ inv: InvitacionLeida; precarga: PrecargaCmc | null } | null> {
  const db = createAdminSupabase()
  const { data } = await db.from('onboarding_tokens').select('id, expires_at, usado, compita_id').eq('token', token).maybeSingle()
  if (!data) return null
  let precarga: PrecargaCmc | null = null
  if (data.compita_id) {
    const { data: c } = await db.from('compitas').select('nombre, email, telefono, zona, descripcion, servicios, foto_url, horarios_disponibles').eq('id', data.compita_id).maybeSingle()
    if (c) precarga = {
      nombre: String(c.nombre ?? ''), email: String(c.email ?? ''), telefono: String(c.telefono ?? ''), zona: String(c.zona ?? ''),
      descripcion: String(c.descripcion ?? ''), servicios: Array.isArray(c.servicios) ? c.servicios.map(String) : [],
      foto_url: typeof c.foto_url === 'string' && c.foto_url ? c.foto_url : null,
      horarios: Array.isArray(c.horarios_disponibles) ? (c.horarios_disponibles as { dia: string; inicio: string; fin: string }[]) : [],
    }
  }
  return { inv: data as InvitacionLeida, precarga }
}

/** Completa el perfil de un compita del CMC con lo que llenó en la planilla. Sigue inactivo hasta la aprobación final del equipo. */
export async function completarPerfilCmc(compitaId: string, datos: {
  telefono: string | null; zona: string; descripcion: string; servicios: string[]; foto_url: string | null; horarios_disponibles: unknown[]
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const set: Record<string, unknown> = {
    telefono: datos.telefono, zona: datos.zona, descripcion: datos.descripcion, servicios: datos.servicios, horarios_disponibles: datos.horarios_disponibles,
  }
  if (datos.foto_url) set.foto_url = datos.foto_url
  const { error } = await createAdminSupabase().from('compitas').update(set).eq('id', compitaId).neq('estado', 'bloqueado')
  return error ? { ok: false, error: error.message } : { ok: true }
}

/** ¿Ya entregó su verificación (cédula, antecedentes, referencias, declaración)? Sin ella un compita no se verifica. */
export async function tieneVerificacion(compitaId: string): Promise<boolean> {
  const { data } = await createAdminSupabase().from('compita_verificacion').select('compita_id').eq('compita_id', compitaId).maybeSingle()
  return !!data
}

type Bloqueo = { ok: false; status: number; error: string }

async function leerParaPlanilla(compitaId: string): Promise<{ ok: true; nombre: string; email: string | null } | Bloqueo> {
  const db = createAdminSupabase()
  const { data: c } = await db.from('compitas').select('nombre, email, estado, verificado, es_demo').eq('id', compitaId).maybeSingle()
  if (!c) return { ok: false, status: 404, error: 'No encontramos a este compita.' }
  if (c.estado === 'bloqueado') return { ok: false, status: 409, error: 'Este compita está bloqueado: no se le envía la planilla.' }
  if (c.verificado) return { ok: false, status: 409, error: 'Este compita ya está verificado: no necesita la planilla.' }
  if (await tieneVerificacion(compitaId)) return { ok: false, status: 409, error: 'Este compita ya entregó su planilla: revisa su verificación en la ficha.' }
  return { ok: true, nombre: String(c.nombre ?? ''), email: c.email ? String(c.email) : null }
}

/** Vista previa de «Enviar planilla»: a quién y por dónde saldría. No envía nada. */
export async function previaEnviarPlanilla(compitaId: string): Promise<({ ok: true; nombre: string; correo: boolean; vigencia: number; envios: EnvioPlanilla[] }) | Bloqueo> {
  const r = await leerParaPlanilla(compitaId)
  if (!r.ok) return r
  return { ok: true, nombre: r.nombre, correo: !!r.email, vigencia: VIGENCIA_DIAS, envios: await historialPlanilla(compitaId) }
}

export interface EnvioPlanilla { fecha: string; por: string | null }

/** Todas las veces que se le envió la planilla (más reciente primero). `por` null = envío automático al aprobarse en el CMC. */
export async function historialPlanilla(compitaId: string): Promise<EnvioPlanilla[]> {
  const { data } = await createAdminSupabase().from('onboarding_tokens').select('created_at, enviado_por').eq('compita_id', compitaId).order('created_at', { ascending: false })
  return (data ?? []).map((t: { created_at: string; enviado_por: string | null }) => ({ fecha: t.created_at, por: t.enviado_por ?? null }))
}

/**
 * Le manda (de nuevo) la planilla a un compita que ya existe y aún no la completó. El enlace anterior sin usar se anula: queda UNO solo vivo.
 * La planilla llega con lo que ya tiene en su perfil precargado. Devuelve el enlace para copiarlo y mandarlo por otro canal.
 */
export async function enviarPlanilla(compitaId: string, enviadoPor: string): Promise<({ ok: true; enlace: string; correo: boolean }) | Bloqueo> {
  const r = await leerParaPlanilla(compitaId)
  if (!r.ok) return r
  await createAdminSupabase().from('onboarding_tokens').update({ usado: true }).eq('compita_id', compitaId).eq('usado', false)
  const enlace = await crearInvitacionPlanillaCmc(compitaId, enviadoPor)
  let correo = false
  if (r.email) { try { await sendInvitacionPlanillaCmc(r.email, r.nombre, enlace); correo = true } catch { /* el equipo igual puede copiar el enlace */ } }
  return { ok: true, enlace, correo }
}
