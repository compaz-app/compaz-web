import { requierePermiso } from '@/lib/permisos'
import { contarFamiliasSinResponsable } from '@/lib/cml-pendientes'
import { ok, serverError, errEspera } from '@/lib/api'
import { limitarConsultas } from '@/lib/guardia-trafico'

// GET /api/admin/pendientes-cml — familias nuevas sin responsable (`n`), para el punto rojo del menú.
export async function GET() {
  const g = await requierePermiso('raiz')
  if (!g.ok) return g.res
  const espera = await limitarConsultas(g.actor.correo, 'pendientes-cml')
  if (espera) return errEspera(espera)
  try { return ok({ n: await contarFamiliasSinResponsable() }) } catch (e) { return serverError(e) }
}
