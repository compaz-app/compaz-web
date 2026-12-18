// Pedirle al compita que vuelva a subir un documento marcado con problema. Solo administrador raíz.
//   GET  ?compita_id&documento  → vista previa: el mensaje propuesto (editable) y por dónde saldría. No envía nada.
//   POST { compita_id, documento, mensaje } → «Enviar este mensaje»: manda el texto (el que el equipo vio y pudo editar) por correo y Telegram,
//        con el enlace a su «Mi perfil». Devuelve el enlace para copiarlo y mandarlo por otro canal.
import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { esDocumento, pedirDocumento, previaPedirDocumento } from '@/lib/revision-verificacion'
import { anotarAccion } from '@/lib/acciones-equipo'
import { ok, err, serverError } from '@/lib/api'

const esId = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)

export async function GET(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const id = req.nextUrl.searchParams.get('compita_id'); const documento = req.nextUrl.searchParams.get('documento')
  if (!esId(id)) return err('Falta el id del compita')
  if (!esDocumento(documento)) return err('Documento inválido')
  try {
    const r = await previaPedirDocumento(id, documento)
    if (!r.ok) return err(r.error, r.status)
    return ok({ nombre: r.nombre, mensaje: r.mensaje, pie: r.pie, correo: r.correo, telegram: r.telegram })
  } catch (e) { return serverError(e) }
}

export async function POST(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const body = await req.json().catch(() => null) as { compita_id?: unknown; documento?: unknown; mensaje?: unknown } | null
  if (!body || !esId(body.compita_id)) return err('Falta el id del compita')
  if (!esDocumento(body.documento)) return err('Documento inválido')
  try {
    const r = await pedirDocumento(body.compita_id, body.documento, body.mensaje)
    if (!r.ok) return err(r.error, r.status)
    await anotarAccion(g.actor.correo, `pidió volver a subir un documento a un compita (${body.documento})`, { tipo: 'compita', id: body.compita_id })
    return ok({ enlace: r.enlace, correo: r.correo, telegram: r.telegram })
  } catch (e) { return serverError(e) }
}
