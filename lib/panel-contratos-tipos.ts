// Más, Contratos: quién aceptó su contrato o acuerdo y quién no (lógica PURA, sin base de datos).
// Un contrato "exento" es de una cuenta anterior a los contratos: no le toca aceptar. "Desactualizado" = aceptó una versión anterior y la vigente es otra.
export type EstadoContrato = 'aceptado' | 'pendiente' | 'desactualizado' | 'exento'
export type TipoContrato = 'cliente' | 'compita'

export interface FilaContrato {
  id: string
  tipo: TipoContrato
  nombre: string
  estado: EstadoContrato
  /** Versión que aceptó (la última), si aceptó alguna. */
  version: string | null
  aceptadoEn: string | null
  /** Primeros caracteres del hash del texto que aceptó (la constancia completa vive en la base). */
  hash: string | null
  /** Solo compitas: el equipo ya lo aprobó (verificó). Hasta entonces no hay nada que pedirle. */
  aprobado: boolean
}

/** El estado de una persona frente al contrato vigente. Pura. */
export function estadoContrato(p: { requerido: boolean; versionAceptada: string | null; vigente: string }): EstadoContrato {
  if (p.versionAceptada === p.vigente) return 'aceptado'
  if (!p.requerido) return 'exento'
  return p.versionAceptada ? 'desactualizado' : 'pendiente'
}

export const VER_CONTRATOS = ['pendientes', 'aceptados', 'exentos'] as const
export type VerContratos = (typeof VER_CONTRATOS)[number]
export const leerVerContratos = (v: unknown): VerContratos => (VER_CONTRATOS as readonly string[]).includes(String(v)) ? (v as VerContratos) : 'pendientes'
export const leerTipoContrato = (v: unknown): TipoContrato => (v === 'compita' ? 'compita' : 'cliente')

/** Qué filas van en cada pestaña: Pendientes junta los pendientes y los desactualizados. Pura. */
export function filtrarContratos(filas: FilaContrato[], ver: VerContratos, tipo: TipoContrato): FilaContrato[] {
  const delTipo = filas.filter((f) => f.tipo === tipo)
  if (ver === 'aceptados') return delTipo.filter((f) => f.estado === 'aceptado')
  if (ver === 'exentos') return delTipo.filter((f) => f.estado === 'exento')
  return delTipo.filter((f) => f.estado === 'pendiente' || f.estado === 'desactualizado')
}

export const contarContratos = (filas: FilaContrato[], tipo: TipoContrato) =>
  Object.fromEntries(VER_CONTRATOS.map((v) => [v, filtrarContratos(filas, v, tipo).length])) as Record<VerContratos, number>

export interface DatosContratos { filas: FilaContrato[]; vigentes: { cliente: string; compita: string } }
