export type CanalCml = string
export interface OpcionesCml { responsables: string[]; estados: string[]; calificaciones: string[]; canales: string[]; resultados: string[]; /** La fuente admite los eventos v3. */ eventos?: boolean }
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
  /** Solo con la fuente Supabase: motivo con el que se cerró como Perdido. */
  motivoPerdida?: string
  historial?: ContactoCml[]
  // v3 (eventos y agenda con hora). Opcionales: el panel sigue funcionando con una fuente sin v3 (queda en solo lectura).
  /** Teléfono tal como está en la fuente (para deducir la zona horaria). */
  telefono?: string
  email?: string
  /** Próxima cita como instante UTC (ISO) y su tipo. Vacío = cita antigua (solo `fecha`) o sin cita. */
  proximoUtc?: string
  tipoProximo?: string
  /** Zona IANA de la familia guardada con la última cita, y la corregida a mano (manda). */
  zonaFamilia?: string
  zonaManual?: string
  /** Observaciones escritas en la hoja antes de la bitácora (solo en la ficha). */
  observacionesHoja?: string
}

/** Motivos de pérdida ofrecidos en la ficha. Cerrar como Perdido exige uno. */
export const MOTIVOS_PERDIDA = ['Presupuesto', 'Ya lo resolvió la familia', 'Zona sin cobertura', 'No era el perfil', 'Dejó de responder', 'Otro'] as const

/** Estados que cierran el seguimiento: el resto siempre tiene próxima acción con fecha. */
export function cerradoCml(estado: string) { return estado === 'Cliente' || estado === 'Perdido' }

/**
 * Regla del CML: un lead abierto nunca se queda sin siguiente paso. Devuelve el error para mostrar, o null si está bien.
 * `hoy` en AAAA-MM-DD (Nueva York). La fecha no puede ser anterior a hoy cuando se fija o se cambia.
 */
export function errorSiguientePaso(accion: string, fecha: string, hoy: string): string | null {
  if (!accion.trim() || !fecha) return 'Indica la próxima acción y su fecha: ningún lead abierto se queda sin siguiente paso.'
  if (fecha < hoy) return 'La fecha de la próxima acción no puede ser anterior a hoy.'
  return null
}

export type BandejaCml = { estado: 'lista'; leads: LeadCml[]; hoy: string; opciones: OpcionesCml; eventos?: boolean } | { estado: 'cargando' | 'sin_conexion' | 'sin_configurar' }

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

// ── Fuentes del CML (hoja o Supabase): mismo contrato para las dos ──────────

export interface ContactoNuevoCml {
  id: string; operador: string; canal: CanalCml; resultado: string; nota: string
  /** Vacíos solo cuando el lead ya está cerrado (Cliente o Perdido). */
  proximaAccion: string; fechaProxima: string
}

export interface SeguimientoNuevoCml {
  id: string; actor: string; revision: string
  estado: string; accion: string; fecha: string; motivo: string
  /** undefined = no cambia. */
  responsable?: string; calificacion?: string
}

export interface FuenteCml {
  opciones(): Promise<OpcionesCml>
  listar(): Promise<LeadCml[]>
  ficha(id: string): Promise<LeadCml>
  registrarContacto(c: ContactoNuevoCml): Promise<void>
  /** Aplica solo lo que cambió respecto de `actual`. Devuelve cuántas escrituras hizo. */
  guardarSeguimiento(s: SeguimientoNuevoCml, actual: LeadCml): Promise<number>
  convertir(id: string, actor: string): Promise<void>
  /** v3: un evento atómico e idempotente (contacto con nota, agenda, zona, asignación, cierre, reapertura).
   *  Si la fuente no lo tiene, la pantalla nueva queda en solo lectura. */
  registrarEvento?(idLead: string, idActividad: string, evento: Record<string, unknown>): Promise<void>
}

/** Rechazo de una fuente con un mensaje que se puede mostrar tal cual, o escritura a medias. */
export class ErrorFuenteCml extends Error {
  constructor(readonly tipo: 'rechazo' | 'parcial' | 'conexion', mensaje: string) {
    super(mensaje)
    this.name = 'ErrorFuenteCml'
  }
}
