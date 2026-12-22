// CML · Familias: resumen diario al equipo por Telegram (chat del administrador), cada mañana a las 8 (hora de Nueva York).
//
// Cuenta lo que pide acción hoy: siguientes pasos vencidos, los de hoy, leads nuevos sin tocar, sin calificar y
// familias válidas sin responsable. Con el CML en Supabase añade una red de seguridad: familias que se inscribieron
// por la web desde el cambio y no tienen lead (si el disparador fallara, aquí aparecen).
// Apagado salvo CML_RESUMEN_DIARIO=activo. Sale una vez al día. Solo códigos y responsables, sin datos de la familia.
import { reclamarUnaVez } from '@/lib/cron'
import { SITE_URL } from '@/lib/email'
import { esc } from '@/lib/html'
import { fuenteCml, nombreFuenteCml } from '@/lib/cml-fuente'
import { interruptorCml } from '@/lib/cml-interruptor'
import { cerradoCml, type LeadCml } from '@/lib/cml-tipos'
import { createAdminSupabase } from '@/lib/supabase-server'
import { avisarAdmin } from '@/lib/telegram'

export const hoyNY = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }).format(new Date())

export interface CuentasCml {
  abiertos: number; vencidos: string[]; hoy: string[]; nuevos: string[]; porCalificar: string[]; sinResponsable: string[]
}

/** Función pura: qué pide acción hoy. */
export function cuentasCml(leads: readonly LeadCml[], hoy: string): CuentasCml {
  const c: CuentasCml = { abiertos: 0, vencidos: [], hoy: [], nuevos: [], porCalificar: [], sinResponsable: [] }
  for (const l of leads) {
    if (cerradoCml(l.estado)) continue
    c.abiertos++
    if (!l.calificacion) c.porCalificar.push(l.id)
    if (l.calificacion === 'Familia válida' && !l.responsable) c.sinResponsable.push(l.id)
    if (l.fecha && l.fecha < hoy) c.vencidos.push(`${l.id}${l.responsable ? ` (${l.responsable})` : ''}`)
    else if (l.fecha === hoy) c.hoy.push(`${l.id}${l.responsable ? ` (${l.responsable})` : ''}`)
    if (!l.estado || l.estado === 'Nuevo') c.nuevos.push(l.id)
  }
  return c
}

const lista = (xs: string[], max = 6) => esc(xs.slice(0, max).join(', ') + (xs.length > max ? ` y ${xs.length - max} más` : ''))

export function textoResumenCml(c: CuentasCml, familiasSinLead: number, fuente: 'hoja' | 'supabase'): string {
  const lineas = [`<b>CML · Familias, hoy</b>`, `${c.abiertos} leads abiertos (${fuente === 'supabase' ? 'Supabase' : 'hoja 02'}).`]
  if (c.vencidos.length) lineas.push(`Vencidos: ${c.vencidos.length}: ${lista(c.vencidos)}`)
  if (c.hoy.length) lineas.push(`Para hoy: ${c.hoy.length}: ${lista(c.hoy)}`)
  if (c.nuevos.length) lineas.push(`Nuevos sin contactar: ${c.nuevos.length}`)
  if (c.porCalificar.length) lineas.push(`Sin calificar: ${c.porCalificar.length}`)
  if (c.sinResponsable.length) lineas.push(`Familias válidas sin responsable: ${c.sinResponsable.length}: ${lista(c.sinResponsable)}`)
  if (familiasSinLead) lineas.push(`<b>Revisar:</b> ${familiasSinLead} inscripciones de familia de la web sin lead en el CML.`)
  if (lineas.length === 2) lineas.push('Nada vencido ni pendiente para hoy.')
  lineas.push(`<a href="${SITE_URL}/panel?sec=cml">Abrir el CML</a>`)
  return lineas.join('\n')
}

/** Familias de la web desde el cambio sin lead propio ni lead abierto de la misma persona. 0 si no se puede comprobar. */
export async function familiasSinLead(desde: string): Promise<number> {
  const admin = createAdminSupabase()
  const { data: post, error } = await admin.from('postulaciones').select('id, persona_id, clasificacion')
    .eq('tipo', 'familia').gte('recibida_en', desde).limit(500)
  if (error) return 0
  const filas = ((post ?? []) as { id: string; persona_id: string; clasificacion: string }[]).filter(p => p.clasificacion !== 'repetida')
  if (!filas.length) return 0
  const [porPostulacion, porPersona] = await Promise.all([
    admin.from('leads').select('postulacion_id').in('postulacion_id', filas.map(f => f.id)),
    admin.from('leads').select('persona_id').in('persona_id', filas.map(f => f.persona_id)),
  ])
  if (porPostulacion.error || porPersona.error) return 0
  const conLead = new Set(((porPostulacion.data ?? []) as { postulacion_id: string }[]).map(l => l.postulacion_id))
  const personas = new Set(((porPersona.data ?? []) as { persona_id: string }[]).map(l => l.persona_id))
  return filas.filter(f => !conLead.has(f.id) && !personas.has(f.persona_id)).length
}

export type ResultadoResumenCml = { enviado: boolean; motivo?: 'apagado' | 'ya_enviado' | 'error_telegram' }

export async function enviarResumenCml(hoy = hoyNY()): Promise<ResultadoResumenCml> {
  if (process.env.CML_RESUMEN_DIARIO?.trim().toLowerCase() !== 'activo') return { enviado: false, motivo: 'apagado' }
  const nombre = await nombreFuenteCml()
  const leads = await fuenteCml(nombre).listar()
  const interruptor = await interruptorCml()
  const sinLead = interruptor.activo && interruptor.desde ? await familiasSinLead(interruptor.desde) : 0
  if (!(await reclamarUnaVez(`cml_resumen:${hoy}`))) return { enviado: false, motivo: 'ya_enviado' }
  const enviado = await avisarAdmin(textoResumenCml(cuentasCml(leads, hoy), sinLead, nombre))
  return enviado ? { enviado: true } : { enviado: false, motivo: 'error_telegram' }
}
