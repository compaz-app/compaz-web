import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { enviarEnlaceAcuerdoCompita, anotarAccion } from '@/lib/acciones-equipo'
import { ok, err } from '@/lib/api'

// POST /api/admin/enviar-acuerdo { compita_id } — le manda al compita un enlace nuevo para leer y aceptar su acuerdo (Telegram, o correo si no tiene Telegram).
export async function POST(req: NextRequest) {
  const g = await requierePermiso('cuentas'); if (!g.ok) return g.res
  const { compita_id } = (await req.json().catch(() => ({})) as { compita_id?: string })
  if (!compita_id || typeof compita_id !== 'string') return err('Parámetros inválidos')
  const por = await enviarEnlaceAcuerdoCompita(compita_id)
  if (!por) return err('Este compita no tiene cómo recibir el enlace (ni Telegram ni correo), o está bloqueado.', 409)
  await anotarAccion(g.actor.correo, 'le mandó al compita el enlace de su acuerdo', { tipo: 'compita', id: compita_id })
  return ok({ compita_id, por })
}
