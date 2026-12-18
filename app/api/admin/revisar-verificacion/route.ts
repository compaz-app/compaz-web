// POST /api/admin/revisar-verificacion — aprueba una parte de la verificación (cédula, antecedentes, redes, referencias),
// la marca con problema (con motivo de la lista) o la devuelve a pendiente. Solo administrador raíz: son documentos de identidad.
import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { esParte, revisarParte, type EstadoParte } from '@/lib/revision-verificacion'
import { anotarAccion } from '@/lib/acciones-equipo'
import { ok, err, serverError } from '@/lib/api'

export async function POST(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const body = await req.json().catch(() => null) as { compita_id?: unknown; parte?: unknown; estado?: unknown; motivo?: unknown; nota?: unknown } | null
  if (!body || typeof body.compita_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.compita_id)) return err('Falta el id del compita')
  if (!esParte(body.parte)) return err('Parte de la verificación inválida')
  if (body.estado !== 'aprobado' && body.estado !== 'problema' && body.estado !== 'pendiente') return err('Estado inválido')
  try {
    const r = await revisarParte(body.compita_id, body.parte, body.estado === 'pendiente' ? null : (body.estado as EstadoParte), { motivo: body.motivo, nota: body.nota }, g.actor.correo)
    if (!r.ok) return err(r.error, r.status)
    await anotarAccion(g.actor.correo, `revisó la verificación de un compita (${body.parte}: ${body.estado})`, { tipo: 'compita', id: body.compita_id as string })
    return ok({ revision: r.revision })
  } catch (e) { return serverError(e) }
}
