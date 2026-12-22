// Tiempo del CML · funciones PURAS (sin red ni base de datos): las usan la bandeja, la ficha y las pruebas.
// Regla: la cita se guarda como INSTANTE (UTC) + zona IANA de la familia. Cada operador la ve en la zona de su navegador
// (Lucho en Nueva York, Juan en Santiago) y la familia en la suya. Siempre zonas IANA con Intl, nunca desfases fijos:
// EE. UU., Chile y Europa cambian de hora en fechas distintas.
import type { LeadCml } from './cml-tipos'
import { zonaPorTelefono } from './zona-telefono'

export const ZONA_RESPALDO = 'America/New_York'
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

/** Día (AAAA-MM-DD) y hora (HH:MM, 24 h) de un instante en una zona. */
export function partesEnZona(ms: number, zona: string): { dia: string; hora: string } {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(ms)).map(x => [x.type, x.value]))
  return { dia: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` }
}

/** Instante UTC de una hora local en una zona («las 10:00 del 28-dic en Houston»). Resuelve los cambios de hora. */
export function instanteDesdeLocal(dia: string, hora: string, zona: string): number {
  const [y, m, d] = dia.split('-').map(Number)
  const [h, mi] = hora.split(':').map(Number)
  const deseado = Date.UTC(y, m - 1, d, h, mi)
  let ms = deseado
  for (let i = 0; i < 3; i++) {
    const p = partesEnZona(ms, zona)
    const [py, pm, pd] = p.dia.split('-').map(Number)
    const [ph, pmi] = p.hora.split(':').map(Number)
    const visto = Date.UTC(py, pm - 1, pd, ph, pmi)
    if (visto === deseado) break
    ms += deseado - visto
  }
  return ms
}

export function zonaNavegador(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ZONA_RESPALDO } catch { return ZONA_RESPALDO }
}

/** «3:00 p. m.» */
export function hora12(hora: string): string {
  const [h, m] = hora.split(':').map(Number)
  return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`
}

export function sumarDias(dia: string, n: number): string {
  const [y, m, d] = dia.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** «Hoy», «Mañana» o «3 sep». */
export function diaCorto(dia: string, hoy: string): string {
  if (dia === hoy) return 'Hoy'
  if (dia === sumarDias(hoy, 1)) return 'Mañana'
  const [, m, d] = dia.split('-').map(Number)
  return `${d} ${MESES[m - 1]}`
}

/** «Vie 25 dic» */
export function diaLargo(dia: string): string {
  const [y, m, d] = dia.split('-').map(Number)
  return `${DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]} ${d} ${MESES[m - 1]}`
}

/** Para la familia, antes de las 8 a. m. o desde las 9 p. m. no se llama. */
export function fueraDeHorario(hora: string): boolean {
  const h = Number(hora.split(':')[0])
  return h < 8 || h >= 21
}

/** Zona de la familia: la corregida a mano manda; si no, la del teléfono; si no, la guardada con la última cita; si no, respaldo. */
export function zonaFamilia(lead: Pick<LeadCml, 'zonaManual' | 'zonaFamilia' | 'telefono'>): { zona: string; deducida: boolean; revisar: boolean } {
  if (lead.zonaManual) return { zona: lead.zonaManual, deducida: false, revisar: false }
  const t = zonaPorTelefono(lead.telefono ?? '')
  if (t) return { zona: t.zona, deducida: true, revisar: false }
  if (lead.zonaFamilia) return { zona: lead.zonaFamilia, deducida: false, revisar: false }
  return { zona: ZONA_RESPALDO, deducida: true, revisar: true }
}

export const abiertoCml = (lead: Pick<LeadCml, 'estado'>) => lead.estado !== 'Cliente' && lead.estado !== 'Perdido'

/** Calificaciones del Centro de Mando que no son una familia que haya que asignar: pruebas, duplicados,
 *  aspirantes a Compita que entraron por el formulario de familias y leads ya descartados al calificar.
 *  No cuentan en Nuevos ni Vencidos (antes las tarjetas marcaban en rojo filas que nadie debía atender). */
export const CALIFICACIONES_FUERA = ['Prueba', 'Duplicado', 'Aspirante Compita', 'No calificado']
export const esFamiliaPorTrabajar = (lead: Pick<LeadCml, 'calificacion'>) => !CALIFICACIONES_FUERA.includes((lead.calificacion ?? '').trim())

export type CitaVista = {
  tipo: 'Llamar' | 'Escribir' | ''
  /** Día y hora en la zona del operador. Sin hora = cita antigua del CML (solo tenía fecha). */
  dia: string; hora: string
  /** Hora de la familia, si se conoce. */
  horaFamilia: string; diaFamilia: string
  ms: number | null
}

/** La próxima cita tal como la ve el operador. Las citas antiguas (solo fecha, sin instante) se respetan como «ese día». */
export function citaParaOperador(lead: LeadCml, zonaOperador: string): CitaVista | null {
  const tipo = lead.tipoProximo === 'Llamar' || lead.tipoProximo === 'Escribir' ? lead.tipoProximo : ''
  const ms = lead.proximoUtc ? Date.parse(lead.proximoUtc) : NaN
  if (Number.isFinite(ms)) {
    const yo = partesEnZona(ms, zonaOperador)
    const fam = partesEnZona(ms, zonaFamilia(lead).zona)
    return { tipo, dia: yo.dia, hora: yo.hora, diaFamilia: fam.dia, horaFamilia: fam.hora, ms }
  }
  if (lead.fecha) return { tipo, dia: lead.fecha, hora: '', diaFamilia: lead.fecha, horaFamilia: '', ms: null }
  return null
}

export type Momento = 'por_contactar' | 'atrasada' | 'hoy' | 'proxima'

export function momentoCita(lead: LeadCml, hoy: string, zonaOperador: string): Momento {
  const c = citaParaOperador(lead, zonaOperador)
  if (!c) return 'por_contactar'
  if (c.dia < hoy) return 'atrasada'
  return c.dia === hoy ? 'hoy' : 'proxima'
}

/** Clave de orden dentro de la lista: por contactar, atrasadas (la más antigua primero), hoy por hora, próximas. */
export function ordenarMisFamilias(leads: LeadCml[], hoy: string, zonaOperador: string): LeadCml[] {
  const rango: Record<Momento, number> = { por_contactar: 0, atrasada: 1, hoy: 2, proxima: 3 }
  const clave = (l: LeadCml) => { const c = citaParaOperador(l, zonaOperador); return c ? `${c.dia}T${c.hora || '00:00'}` : '' }
  return [...leads].sort((a, b) => rango[momentoCita(a, hoy, zonaOperador)] - rango[momentoCita(b, hoy, zonaOperador)]
    || clave(a).localeCompare(clave(b)) || a.nombre.localeCompare(b.nombre, 'es'))
}

/** Sin responsable: «nuevo» si llegó hace menos de 24 h; «vencido» si lleva más. Con solo la fecha de llegada (sin hora),
 *  se cuenta como nuevo el día que llegó y como vencido desde el día siguiente. */
export function sinResponsable(lead: LeadCml, ahoraMs: number, hoyOperador: string): 'nuevo' | 'vencido' | null {
  if (lead.responsable || !abiertoCml(lead) || !esFamiliaPorTrabajar(lead)) return null
  const exacta = lead.ingresoExacto ? Date.parse(lead.ingresoExacto) : NaN
  if (Number.isFinite(exacta)) return ahoraMs - exacta < 24 * 3600_000 ? 'nuevo' : 'vencido'
  return !lead.ingreso || lead.ingreso >= hoyOperador ? 'nuevo' : 'vencido'
}
