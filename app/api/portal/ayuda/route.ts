// POST /api/portal/ayuda { tema, texto } — el cliente le escribe al equipo desde el botón Ayuda de su portal.
import { NextRequest } from 'next/server'
import { getClienteActivo } from '@/lib/auth'
import { enviarMensajeAyuda } from '@/lib/ayuda-portal'
import { ok, err, errEspera, unauthorized, serverError } from '@/lib/api'

export async function POST(req: NextRequest) {
  const cli = await getClienteActivo()
  if (!cli) return unauthorized()
  const b = await req.json().catch(() => null) as { tema?: unknown; texto?: unknown } | null
  try {
    const r = await enviarMensajeAyuda({ id: cli.id, nombre: String(cli.user_metadata?.nombre ?? cli.email ?? '') }, b?.tema, b?.texto)
    if (r.ok) return ok({ agregado: r.agregado })
    return 'espera' in r ? errEspera(r.espera) : err(r.error, r.status)
  } catch (e) { return serverError(e) }
}
