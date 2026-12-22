// Eventos del CML v3 · validación PURA antes de llamar al puente (el puente vuelve a validar todo bajo su bloqueo).
// Un evento = una acción de la ficha: contacto (con su observación), observación sola, agenda, zona, asignación, cierre o reapertura.

export type TipoEventoCml = 'contacto' | 'nota' | 'agenda' | 'zona' | 'asignacion' | 'cierre' | 'reapertura'
export type EventoCml = { tipo: TipoEventoCml; operador: string } & Record<string, unknown>

const ZONA = /^(America|Europe|Atlantic|Pacific)\/[A-Za-z_]+(\/[A-Za-z_]+)?$/
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{3})?)?Z$/
const MAX_NOTA = 400

const texto = (v: unknown) => typeof v === 'string' ? v.trim() : ''
const mal = (error: string) => ({ ok: false as const, error })

export function validarEventoCml(v: unknown): { ok: true; datos: EventoCml } | { ok: false; error: string } {
  if (v === null || typeof v !== 'object' || Array.isArray(v)) return mal('Acción de CML inválida.')
  const e = v as Record<string, unknown>
  const operador = texto(e.operador)
  if (!operador) return mal('Selecciona quién eres (Lucho o Juan).')
  const nota = e.nota === undefined ? undefined : texto(e.nota)
  if (nota !== undefined && nota.length > MAX_NOTA) return mal(`La observación es muy larga (máximo ${MAX_NOTA} caracteres).`)
  switch (e.tipo) {
    case 'contacto':
      if (e.canal !== 'Llamada' && e.canal !== 'WhatsApp') return mal('Elige llamada o mensaje.')
      if (typeof e.respondio !== 'boolean') return mal('Indica si respondió.')
      return { ok: true, datos: { tipo: 'contacto', operador, canal: e.canal, respondio: e.respondio, ...(nota ? { nota } : {}) } }
    case 'nota':
      if (!nota) return mal('Escribe la observación.')
      return { ok: true, datos: { tipo: 'nota', operador, nota } }
    case 'agenda': {
      const a = (e.agenda ?? {}) as Record<string, unknown>
      if (a.tipo !== 'Llamar' && a.tipo !== 'Escribir') return mal('Elige llamar o escribir.')
      if (typeof a.instanteUtc !== 'string' || !ISO_UTC.test(a.instanteUtc) || !Number.isFinite(Date.parse(a.instanteUtc))) return mal('Elige la fecha y la hora.')
      if (typeof a.zona !== 'string' || !ZONA.test(a.zona)) return mal('Zona horaria de la familia inválida.')
      return { ok: true, datos: { tipo: 'agenda', operador, agenda: { tipo: a.tipo, instanteUtc: new Date(a.instanteUtc).toISOString(), zona: a.zona } } }
    }
    case 'zona': {
      const z = texto(e.zonaManual)
      if (z && !ZONA.test(z)) return mal('Zona horaria inválida.')
      return { ok: true, datos: { tipo: 'zona', operador, zonaManual: z } }
    }
    case 'asignacion':
      if (!texto(e.responsable)) return mal('Elige el responsable.')
      if (typeof e.esperado !== 'string') return mal('Recarga la ficha antes de asignar.')
      return { ok: true, datos: { tipo: 'asignacion', operador, responsable: texto(e.responsable), esperado: e.esperado.trim() } }
    case 'cierre': {
      if (e.resultado !== 'Cliente' && e.resultado !== 'Perdido') return mal('Cierre inválido.')
      if (e.resultado === 'Cliente' && e.confirmarPago !== true) return mal('¿Se recibió y verificó el primer pago? Confírmalo para continuar.')
      const motivo = texto(e.motivo)
      if (motivo.length > 200) return mal('El motivo es muy largo.')
      return { ok: true, datos: { tipo: 'cierre', operador, resultado: e.resultado, ...(e.resultado === 'Cliente' ? { confirmarPago: true } : {}), ...(motivo ? { motivo } : {}) } }
    }
    case 'reapertura':
      if (e.estado !== 'Nuevo' && e.estado !== 'Contactado' && e.estado !== 'Interesado') return mal('Estado inválido.')
      return { ok: true, datos: { tipo: 'reapertura', operador, estado: e.estado } }
    default:
      return mal('Acción de CML inválida.')
  }
}
