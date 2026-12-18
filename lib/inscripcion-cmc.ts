// Compitas que vienen del CMC (decidido 2026-12-18): el CMC decide quién es habilitado; después la persona completa la planilla
// de inscripción (datos, cédula, antecedentes...) con una invitación que apunta a su perfil ya creado. Sin la planilla no se verifica.
import { randomBytes } from 'crypto'
import { createAdminSupabase } from '@/lib/supabase-server'

const VIGENCIA_DIAS = 14

export interface InvitacionLeida { id: string; expires_at: string; usado: boolean; compita_id: string | null }

/** Crea la invitación a la planilla para un compita que ya existe (alta del CMC). Devuelve el enlace. */
export async function crearInvitacionPlanillaCmc(compitaId: string): Promise<string> {
  const token = randomBytes(20).toString('hex')
  const { error } = await createAdminSupabase().from('onboarding_tokens').insert({
    token, compita_id: compitaId, usado: false, expires_at: new Date(Date.now() + VIGENCIA_DIAS * 86_400_000).toISOString(),
  })
  if (error) throw new Error(error.message)
  return `${process.env.NEXT_PUBLIC_SITE_URL}/onboarding?token=${token}`
}

/** Datos de la invitación y, si apunta a un compita del CMC, lo que ya se sabe de él para precargar el formulario. */
export async function leerInvitacion(token: string): Promise<{ inv: InvitacionLeida; precarga: { nombre: string; email: string } | null } | null> {
  const db = createAdminSupabase()
  const { data } = await db.from('onboarding_tokens').select('id, expires_at, usado, compita_id').eq('token', token).maybeSingle()
  if (!data) return null
  let precarga: { nombre: string; email: string } | null = null
  if (data.compita_id) {
    const { data: c } = await db.from('compitas').select('nombre, email').eq('id', data.compita_id).maybeSingle()
    if (c) precarga = { nombre: String(c.nombre ?? ''), email: String(c.email ?? '') }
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
