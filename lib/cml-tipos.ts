export type CanalCml = string
export interface OpcionesCml { responsables: string[]; estados: string[]; calificaciones: string[]; canales: string[]; resultados: string[] }
export interface ContactoCml { id: string; canal: CanalCml; fecha: string; operador: string; resultado: string; nota: string }

export interface LeadCml {
  id: string
  nombre: string
  ubicacion: string
  campana: string
  origen: string
  medio: string
  whatsapp: string | null
  estado: string
  calificacion: string
  responsable: string
  ingreso: string
  ingresoExacto?: string
  conversion: string
  ultimoContacto: string
  accion: string
  fecha: string
  revision: string
  historial?: ContactoCml[]
}

export type BandejaCml = { estado: 'lista'; leads: LeadCml[]; hoy: string; opciones: OpcionesCml } | { estado: 'cargando' | 'sin_conexion' | 'sin_configurar' }

export function hitosContactoCml(historial: readonly ContactoCml[]) {
  const ordenados = [...historial].sort((a, b) => a.fecha.localeCompare(b.fecha))
  return { primerIntento: ordenados[0], primeraRespuesta: ordenados.find(c => c.resultado === 'Respondió') }
}

export function minutosDesdeAlta(alta: string | undefined, hito: string | undefined) {
  const diferencia = Date.parse(hito ?? '') - Date.parse(alta ?? '')
  return Number.isFinite(diferencia) && diferencia >= 0 ? Math.floor(diferencia / 60000) : null
}

export function ultimoContactoCml(lead: Pick<LeadCml, 'ultimoContacto' | 'historial'>) {
  const fechaLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
  return (lead.historial ?? []).reduce((ultima, contacto) => {
    const dia = fechaLocal.format(new Date(contacto.fecha))
    return dia > ultima ? dia : ultima
  }, lead.ultimoContacto)
}

export function prioridadCml(lead: LeadCml, hoy: string) {
  if (!lead.calificacion) return 'Por calificar'
  if (lead.estado === 'Cliente' || lead.estado === 'Perdido') return 'Cerrado'
  if (lead.fecha && lead.fecha < hoy) return 'Vencido'
  if (lead.fecha === hoy) return 'Hoy'
  if (!lead.estado || lead.estado === 'Nuevo') return 'Nuevo'
  return lead.fecha ? 'Programado' : 'Sin fecha'
}
