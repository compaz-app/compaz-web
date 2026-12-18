import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { resolverIdentidad } from '@/lib/llegada-identidad'
import { ok, err } from '@/lib/api'

// POST /api/admin/identidad-llegada { visita_id, decision: 'continuar' | 'cancelar' } — el administrador decide sobre una visita detenida porque el cliente
// dijo «no es mi compita». Solo el administrador: es una decisión de seguridad. «continuar» la destraba; «cancelar» la cancela sin costo y bloquea al compita.
export async function POST(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const b = (await req.json().catch(() => ({}))) as { visita_id?: unknown; decision?: unknown }
  if (typeof b.visita_id !== 'string' || !b.visita_id) return err('visita_id requerido')
  if (b.decision !== 'continuar' && b.decision !== 'cancelar') return err('decision debe ser continuar o cancelar')
  const r = await resolverIdentidad(b.visita_id, b.decision, g.actor.correo)
  return r.ok ? ok({ resuelta: true }) : err(r.error, r.status)
}
