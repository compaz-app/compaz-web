// Revisión de la verificación por partes: tipos, motivos y textos. SIN base de datos ni correo, para que también lo use el navegador (la ficha del panel).
// La lógica con base de datos vive en lib/revision-verificacion.ts.

export const DOCUMENTOS = ['cedula', 'antecedentes'] as const
export type DocumentoVerificacion = typeof DOCUMENTOS[number]
export const REDES = ['instagram', 'facebook', 'x', 'otra'] as const
export type RedVerificacion = typeof REDES[number]
/** Cada pieza se revisa POR SEPARADO (2026-12-19): los dos documentos, cada red social y cada referencia (ref_1, ref_2). */
export type ParteVerificacion = DocumentoVerificacion | `red_${RedVerificacion}` | `ref_${number}`
export type TipoParte = 'documento' | 'red' | 'referencia'
export type EstadoParte = 'aprobado' | 'problema'

export const NOMBRE_DOCUMENTO: Record<DocumentoVerificacion, string> = { cedula: 'Cédula', antecedentes: 'Antecedentes penales' }
export const NOMBRE_RED: Record<RedVerificacion, string> = { instagram: 'Instagram', facebook: 'Facebook', x: 'X', otra: 'Otra red' }

export function tipoParte(p: string): TipoParte { return p.startsWith('red_') ? 'red' : p.startsWith('ref_') ? 'referencia' : 'documento' }
export function nombreParte(p: string): string {
  if (p.startsWith('red_')) return NOMBRE_RED[p.slice(4) as RedVerificacion] ?? p
  if (p.startsWith('ref_')) return `Referencia ${p.slice(4)}`
  return NOMBRE_DOCUMENTO[p as DocumentoVerificacion] ?? p
}

/** Motivos de la lista para un DOCUMENTO. `frase` es lo que se le dice al compita; `etiqueta` es lo que ve el equipo. */
export const MOTIVOS = {
  borroso: { etiqueta: 'Borroso', frase: 'la foto salió borrosa' },
  cortado: { etiqueta: 'Cortado', frase: 'el documento aparece cortado' },
  ilegible: { etiqueta: 'No se lee', frase: 'no se alcanza a leer' },
  no_coincide: { etiqueta: 'No coincide con la cédula', frase: 'los datos no coinciden con los de tu cédula' },
  vencido: { etiqueta: 'Vencido', frase: 'el documento está vencido' },
  otro: { etiqueta: 'Otro', frase: 'hay un detalle que no nos permite validarlo' },
} as const
export type MotivoRevision = keyof typeof MOTIVOS
export const MOTIVOS_IDS = Object.keys(MOTIVOS) as MotivoRevision[]
/** Motivos para una RED SOCIAL y para una REFERENCIA: solo los ve el equipo (no se le pide nada al compita). */
export const MOTIVOS_RED = { no_abre: 'No abre', privada: 'Está privada', otra_persona: 'No parece ser la persona', otro: 'Otro' } as const
export const MOTIVOS_REF = { no_respondio: 'No respondió', no_confirma: 'No lo confirmó', numero_malo: 'El número no funciona', otro: 'Otro' } as const

/** Los motivos válidos de una pieza, en el orden de la lista. */
export function motivosDe(parte: string): { id: string; etiqueta: string }[] {
  const t = tipoParte(parte)
  if (t === 'red') return Object.entries(MOTIVOS_RED).map(([id, etiqueta]) => ({ id, etiqueta }))
  if (t === 'referencia') return Object.entries(MOTIVOS_REF).map(([id, etiqueta]) => ({ id, etiqueta }))
  return MOTIVOS_IDS.map((id) => ({ id, etiqueta: MOTIVOS[id].etiqueta }))
}
export const motivoValido = (parte: string, motivo: unknown): motivo is string => typeof motivo === 'string' && motivosDe(parte).some((m) => m.id === motivo)
export const etiquetaMotivo = (parte: string, motivo: string | undefined): string => motivosDe(parte).find((m) => m.id === motivo)?.etiqueta ?? 'Problema'
export const NOTA_MAX = 300

export interface ParteRevisada { estado: EstadoParte; motivo?: string; nota?: string; por: string; en: string }
export type Revision = Partial<Record<string, ParteRevisada>>

export const esDocumento = (x: unknown): x is DocumentoVerificacion => typeof x === 'string' && (DOCUMENTOS as readonly string[]).includes(x)
export const esParte = (x: unknown): x is ParteVerificacion => esDocumento(x) || (typeof x === 'string' && (/^red_(instagram|facebook|x|otra)$/.test(x) || /^ref_[1-5]$/.test(x)))

/** Verificar exige cédula y antecedentes aprobados. Las redes y las referencias se revisan pero no frenan. */
export function documentosFaltantes(rev: Revision | null | undefined): DocumentoVerificacion[] {
  return DOCUMENTOS.filter((d) => rev?.[d]?.estado !== 'aprobado')
}
export const puedeVerificar = (rev: Revision | null | undefined) => documentosFaltantes(rev).length === 0

/** Resumen de una línea para la ficha: «Verificación: cédula aprobada · antecedentes con problema · redes 1 de 2 revisadas · referencias 1 de 2 confirmadas». */
export function resumenRevision(rev: Revision | null | undefined, totales?: { redes: number; referencias: number }): string {
  const doc = (d: DocumentoVerificacion) => {
    const e = rev?.[d]?.estado
    return `${d === 'cedula' ? 'cédula' : 'antecedentes'} ${e === 'aprobado' ? 'aprobada' : e === 'problema' ? 'con problema' : 'pendiente'}`
  }
  const cuenta = (prefijo: string) => Object.entries(rev ?? {}).filter(([k, v]) => k.startsWith(prefijo) && v?.estado === 'aprobado').length
  const partes = DOCUMENTOS.map(doc)
  if (totales?.redes) partes.push(`redes ${cuenta('red_')} de ${totales.redes} revisadas`)
  if (totales?.referencias) partes.push(`referencias ${cuenta('ref_')} de ${totales.referencias} confirmadas`)
  return `Verificación: ${partes.join(' · ')}`
}

/** Lo que va DESPUÉS del enlace y no se edita: cómo volver si el enlace venció y qué pasa luego. */
export const PIE_PEDIR_DOCUMENTO = 'Si el enlace venció, escribe /perfil y te mandamos otro. Cuando lo recibamos terminamos tu revisión.'
export const MENSAJE_MIN = 20
export const MENSAJE_MAX = 800

/** Mensaje amable para pedir el documento otra vez: es el que el equipo ve y puede editar antes de enviar. Sin emojis; termina en «:» porque lo sigue el enlace. */
export function textoPedirDocumento(o: { nombre: string; documento: DocumentoVerificacion; motivo?: string; nota?: string; rev: Revision }): string {
  const otro: DocumentoVerificacion = o.documento === 'cedula' ? 'antecedentes' : 'cedula'
  const aprobadoOtro = o.rev[otro]?.estado === 'aprobado'
  const nombreOtro = otro === 'cedula' ? 'tu cédula' : 'tus antecedentes penales'
  const nombreDoc = o.documento === 'cedula' ? 'tu cédula' : 'tus antecedentes penales'
  const frase = o.motivo && o.motivo in MOTIVOS ? MOTIVOS[o.motivo as MotivoRevision].frase : MOTIVOS.otro.frase
  const lista = aprobadoOtro ? `${nombreOtro[0].toUpperCase()}${nombreOtro.slice(1)} quedó lista. ` : ''
  const nota = o.nota ? ` ${o.nota}` : ''
  return `Hola, ${o.nombre}. Ya revisamos tus documentos. ${lista}Con ${nombreDoc} hay un detalle: ${frase}.${nota} Entra a tu perfil, sube el documento de nuevo y listo:`
}
