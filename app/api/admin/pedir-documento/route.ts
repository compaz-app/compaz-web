// POST /api/admin/pedir-documento — le pide al compita volver a subir un documento marcado con problema.
// Le llega un enlace de un solo uso por correo y por Telegram (lo que tenga); también se devuelve para copiarlo. Solo administrador raíz.
import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { esDocumento, pedirDocumento } from '@/lib/revision-verificacion'
import { anotarAccion } from '@/lib/acciones-equipo'
import { ok, err, serverError } from '@/lib/api'

export async function POST(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const body = await req.json().catch(() => null) as { compita_id?: unknown; documento?: unknown } | null
  if (!body || typeof body.compita_id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.compita_id)) return err('Falta el id del compita')
  if (!esDocumento(body.documento)) return err('Documento inválido')
  try {
    const r = await pedirDocumento(body.compita_id, body.documento)
    if (!r.ok) return err(r.error, r.status)
    await anotarAccion(g.actor.correo, `pidió volver a subir un documento a un compita (${body.documento})`, { tipo: 'compita', id: body.compita_id as string })
    return ok({ enlace: r.enlace, correo: r.correo, telegram: r.telegram })
  } catch (e) { return serverError(e) }
}
