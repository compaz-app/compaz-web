import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { rechazarCompita } from '@/lib/compitas'
import { anotarAccion } from '@/lib/acciones-equipo'
import { ok, err, serverError } from '@/lib/api'

// POST /api/admin/rechazar-compita { compita_id, motivo } — el equipo decide no admitir a un compita que aún no está verificado. Guarda el motivo.
export async function POST(req: NextRequest) {
  const g = await requierePermiso('cuentas'); if (!g.ok) return g.res
  const { compita_id, motivo } = (await req.json().catch(() => ({})) as { compita_id?: string; motivo?: unknown })
  if (!compita_id || typeof motivo !== 'string') return err('Parámetros inválidos')
  try {
    const r = await rechazarCompita(compita_id, motivo, g.actor.correo)
    if (!r.ok) return err(r.error, r.status)
  } catch (e) { return serverError(e) }
  await anotarAccion(g.actor.correo, 'rechazó a un compita', { tipo: 'compita', id: compita_id })
  return ok({ compita_id })
}
