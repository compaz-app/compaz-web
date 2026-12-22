// CML · Familias: aviso cuando entra una familia nueva y nadie la tiene asignada.
//
// Por qué: en una campaña, un lead que entra sin responsable es el que se pierde (nadie lo ve como «suyo»).
// Qué hace: cada hora lee la bandeja del CML (la misma fuente que el panel: hoja 02 o Supabase, según el interruptor) y, por cada familia abierta,
// sin responsable y sin descartar, que entró desde CML_ALERTA_DESDE, abre UNA tarea en la bandeja del panel (Atención) y
// suena el Telegram del dueño. Cada lead avisa una sola vez (clave cml_sin_responsable:<CLI-…>).
// Interruptor: sin CML_ALERTA_DESDE (AAAA-MM-DD) no avisa de nada; así el histórico no inunda a nadie y se enciende
// solo cuando se decide (p. ej. el día que arranca la campaña). Solo lee: nunca escribe en el CML.
import { alertaAdmin } from '@/lib/alertas-admin'
import { reclamarUnaVez } from '@/lib/cron'
import { fuenteCml, nombreFuenteCml } from '@/lib/cml-fuente'
import { fechaCml } from '@/lib/cml-hoja'
import type { LeadCml } from '@/lib/cml-tipos'
import { SITE_URL } from '@/lib/email'
import { esc } from '@/lib/html'

/** Calificaciones que NO son una familia por atender (no se avisa de ellas). Vacía = por calificar: sí se avisa. */
const DESCARTADAS = new Set(['Aspirante Compita', 'Prueba', 'No calificado', 'Duplicado'])

export function leerDesdeAlertaCml(): string | null {
  const v = process.env.CML_ALERTA_DESDE?.trim() ?? ''
  return fechaCml(v) ? v : null
}

/** Función pura: qué leads merecen aviso. */
export function familiasSinResponsable(leads: readonly LeadCml[], desde: string): LeadCml[] {
  return leads.filter(l => !l.responsable.trim()
    && l.estado !== 'Cliente' && l.estado !== 'Perdido'
    && !DESCARTADAS.has(l.calificacion)
    && l.ingreso !== '' && l.ingreso >= desde)
}

export function textoAvisoCml(l: LeadCml): string {
  const campana = l.campana ? ` · campaña ${esc(l.campana)}` : ''
  return `🟠 <b>Familia nueva sin responsable</b>\n\n${esc(l.nombre || 'Familia')} (${esc(l.id)})${campana}\nEntró el ${esc(l.ingreso.split('-').reverse().join('/'))}.\n\nAsígnala a Lucho o a Juan en el panel: ${esc(`${SITE_URL}/panel?sec=cml`)}`
}

export type ResultadoAlertaCml = { estado: 'apagado' } | { estado: 'ok'; revisadas: number; sinResponsable: number; avisadas: number }

export async function avisarFamiliasSinResponsable(): Promise<ResultadoAlertaCml> {
  const desde = leerDesdeAlertaCml()
  if (!desde) return { estado: 'apagado' }
  const leads = await fuenteCml(await nombreFuenteCml()).listar()
  const pendientes = familiasSinResponsable(leads, desde)
  let avisadas = 0
  for (const l of pendientes) {
    // Se reclama antes de avisar: si dos ejecuciones se cruzan, solo una avisa.
    if (!(await reclamarUnaVez(`cml_sin_responsable:${l.id}`))) continue
    await alertaAdmin('urgente', textoAvisoCml(l), {
      // Sin «entidad»: el lead aún no es una persona del panel (Personas usa ids de usuario), así la tarea no enlaza a una ficha que no existe.
      categoria: 'cml_sin_responsable', clave: `cml_sin_responsable:${l.id}`,
    })
    avisadas++
  }
  return { estado: 'ok', revisadas: leads.length, sinResponsable: pendientes.length, avisadas }
}
