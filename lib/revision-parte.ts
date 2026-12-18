// Revisión de la verificación por partes: tipos, motivos y textos. SIN base de datos ni correo, para que también lo use el navegador (la ficha del panel).
// La lógica con base de datos vive en lib/revision-verificacion.ts.

export const PARTES = ['cedula', 'antecedentes', 'redes', 'referencias'] as const
export type ParteVerificacion = typeof PARTES[number]
export const DOCUMENTOS = ['cedula', 'antecedentes'] as const
export type DocumentoVerificacion = typeof DOCUMENTOS[number]
export type EstadoParte = 'aprobado' | 'problema'

export const NOMBRE_PARTE: Record<ParteVerificacion, string> = {
  cedula: 'Cédula', antecedentes: 'Antecedentes penales', redes: 'Redes sociales', referencias: 'Referencias',
}

/** Motivos de la lista. `frase` es lo que se le dice al compita; `etiqueta` es lo que ve el equipo. */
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
export const NOTA_MAX = 300

export interface ParteRevisada { estado: EstadoParte; motivo?: MotivoRevision; nota?: string; por: string; en: string }
export type Revision = Partial<Record<ParteVerificacion, ParteRevisada>>

export const esParte = (x: unknown): x is ParteVerificacion => typeof x === 'string' && (PARTES as readonly string[]).includes(x)
export const esDocumento = (x: unknown): x is DocumentoVerificacion => typeof x === 'string' && (DOCUMENTOS as readonly string[]).includes(x)

/** Verificar exige cédula y antecedentes aprobados. */
export function documentosFaltantes(rev: Revision | null | undefined): DocumentoVerificacion[] {
  return DOCUMENTOS.filter((d) => rev?.[d]?.estado !== 'aprobado')
}
export const puedeVerificar = (rev: Revision | null | undefined) => documentosFaltantes(rev).length === 0

/** Resumen de una línea para la ficha: «Verificación: cédula aprobada · antecedentes con problema». */
export function resumenRevision(rev: Revision | null | undefined): string {
  const txt = (d: DocumentoVerificacion) => {
    const e = rev?.[d]?.estado
    const n = d === 'cedula' ? 'cédula' : 'antecedentes'
    return `${n} ${e === 'aprobado' ? 'aprobada' : e === 'problema' ? 'con problema' : 'pendiente'}`
  }
  return `Verificación: ${DOCUMENTOS.map(txt).join(' · ')}`
}

/** Lo que va DESPUÉS del enlace y no se edita: cómo volver si el enlace venció y qué pasa luego. */
export const PIE_PEDIR_DOCUMENTO = 'Si el enlace venció, escribe /perfil y te mandamos otro. Cuando lo recibamos terminamos tu revisión.'
export const MENSAJE_MIN = 20
export const MENSAJE_MAX = 800

/** Mensaje amable para pedir el documento otra vez: es el que el equipo ve y puede editar antes de enviar. Sin emojis; termina en «:» porque lo sigue el enlace. */
export function textoPedirDocumento(o: { nombre: string; documento: DocumentoVerificacion; motivo?: MotivoRevision; nota?: string; rev: Revision }): string {
  const otro: DocumentoVerificacion = o.documento === 'cedula' ? 'antecedentes' : 'cedula'
  const aprobadoOtro = o.rev[otro]?.estado === 'aprobado'
  const nombreOtro = otro === 'cedula' ? 'tu cédula' : 'tus antecedentes penales'
  const nombreDoc = o.documento === 'cedula' ? 'tu cédula' : 'tus antecedentes penales'
  const frase = o.motivo ? MOTIVOS[o.motivo].frase : MOTIVOS.otro.frase
  const lista = aprobadoOtro ? `${nombreOtro[0].toUpperCase()}${nombreOtro.slice(1)} quedó lista. ` : ''
  const nota = o.nota ? ` ${o.nota}` : ''
  return `Hola, ${o.nombre}. Ya revisamos tus documentos. ${lista}Con ${nombreDoc} hay un detalle: ${frase}.${nota} Entra a tu perfil, sube el documento de nuevo y listo:`
}
