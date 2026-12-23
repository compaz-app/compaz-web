import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { contarChatsNuevos } from '@/lib/chat-pendientes'
import { ok, serverError, errEspera } from '@/lib/api'
import { limitarConsultas } from '@/lib/guardia-trafico'

// GET /api/admin/pendientes-chat?desde=<ISO> — conversaciones con mensajes nuevos, para el punto rojo de Seguimiento. Sin `desde`, las del último día.
// `ahora` es la hora del servidor: la pantalla la guarda como "visto".
export async function GET(req: NextRequest) {
  const g = await requierePermiso('chats')
  if (!g.ok) return g.res
  const espera = await limitarConsultas(g.actor.correo, 'pendientes-chat')
  if (espera) return errEspera(espera)
  const d = req.nextUrl.searchParams.get('desde')
  const desde = d && !Number.isNaN(Date.parse(d)) ? new Date(d).toISOString() : new Date(Date.now() - 86_400_000).toISOString()
  const ahora = new Date().toISOString()
  try { return ok({ n: await contarChatsNuevos(desde), ahora }) } catch (e) { return serverError(e) }
}
