import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { eliminarEnLote, MAX_ELIMINAR_LOTE } from '@/lib/cuenta-eliminar'
import { ok, err } from '@/lib/api'

// POST /api/admin/eliminar-lote { tipo: 'cliente' | 'compita', ids: string[], borrar_datos? } — solo el administrador raíz. Elimina varias cuentas del mismo
// tipo con las mismas reglas que la eliminación individual; devuelve el resultado de cada una (una que falle no detiene las demás). Máximo 25 por lote.
export async function POST(req: NextRequest) {
  const g = await requierePermiso('raiz', { peligrosa: true }); if (!g.ok) return g.res
  const b = await req.json().catch(() => null) as { tipo?: unknown; ids?: unknown; borrar_datos?: unknown } | null
  if (!b || (b.tipo !== 'cliente' && b.tipo !== 'compita')) return err('tipo debe ser cliente o compita')
  if (!Array.isArray(b.ids) || b.ids.length === 0) return err('Elige al menos una persona')
  if (!b.ids.every((i) => typeof i === 'string' && /^[0-9a-zA-Z-]{8,64}$/.test(i))) return err('ids no válidos')
  if (new Set(b.ids as string[]).size > MAX_ELIMINAR_LOTE) return err(`Máximo ${MAX_ELIMINAR_LOTE} cuentas por vez`, 400)
  const resultados = await eliminarEnLote(b.tipo, b.ids as string[], g.actor.correo, { borrarDatos: b.borrar_datos === true })
  return ok({ resultados, eliminadas: resultados.filter((r) => r.ok).length, fallidas: resultados.filter((r) => !r.ok).length })
}
