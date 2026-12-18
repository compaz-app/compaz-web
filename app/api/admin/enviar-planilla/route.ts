// Enviarle (de nuevo) la planilla de inscripción a un compita del CMC que aún no la completó. Solo administrador raíz.
//   GET  ?compita_id → vista previa: a quién y por dónde saldría. No envía nada.
//   POST { compita_id } → «Enviar planilla»: crea el enlace (anula el anterior sin usar), lo manda por correo y lo devuelve para copiarlo.
import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { enviarPlanilla, previaEnviarPlanilla } from '@/lib/inscripcion-cmc'
import { anotarAccion } from '@/lib/acciones-equipo'
import { ok, err, serverError } from '@/lib/api'

const esId = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)

export async function GET(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const id = req.nextUrl.searchParams.get('compita_id')
  if (!esId(id)) return err('Falta el id del compita')
  try {
    const r = await previaEnviarPlanilla(id)
    if (!r.ok) return err(r.error, r.status)
    return ok({ nombre: r.nombre, correo: r.correo, vigencia: r.vigencia, envios: r.envios })
  } catch (e) { return serverError(e) }
}

export async function POST(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const body = await req.json().catch(() => null) as { compita_id?: unknown } | null
  if (!body || !esId(body.compita_id)) return err('Falta el id del compita')
  try {
    const r = await enviarPlanilla(body.compita_id, g.actor.correo)
    if (!r.ok) return err(r.error, r.status)
    await anotarAccion(g.actor.correo, 'envió la planilla de inscripción a un compita', { tipo: 'compita', id: body.compita_id })
    return ok({ enlace: r.enlace, correo: r.correo })
  } catch (e) { return serverError(e) }
}
