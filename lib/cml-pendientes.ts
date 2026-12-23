// Punto rojo del CML: familias abiertas, por trabajar y sin responsable. Como el de Pagos, se quita al atenderlas (asignar), no al verlas.
// La hoja del Centro de Mando responde lento, así que la cuenta se guarda 2 minutos; cualquier cambio hecho desde el panel la borra.
import { fuenteCml, nombreFuenteCml } from '@/lib/cml-fuente'
import { abiertoCml, esFamiliaPorTrabajar } from '@/lib/cml-agenda'

const VIGENCIA_MS = 2 * 60_000
let guardado: { n: number; hasta: number } | null = null

export const olvidarCuentaCml = () => { guardado = null }

export async function contarFamiliasSinResponsable(ahora: number = Date.now()): Promise<number> {
  if (guardado && guardado.hasta > ahora) return guardado.n
  const leads = await fuenteCml(await nombreFuenteCml()).listar()
  const n = leads.filter((l) => !l.responsable.trim() && abiertoCml(l) && esFamiliaPorTrabajar(l)).length
  guardado = { n, hasta: ahora + VIGENCIA_MS }
  return n
}
