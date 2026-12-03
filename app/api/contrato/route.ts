// /api/contrato: el contrato del cliente.
// GET: el texto vigente y si esta persona ya lo aceptó (o si no le toca: los clientes de prueba anteriores están exentos).
// POST { version }: acepta el contrato. La versión es la que tenía en pantalla; si el contrato cambió mientras lo leía, no se acepta a ciegas.
// Queda una fila que nunca se edita (lib/contratos.ts): versión, hash y copia del texto, anexos, fecha, IP, navegador y sesión.
import { NextRequest } from 'next/server'
import { getClienteActivo } from '@/lib/auth'
import { ok, err, unauthorized } from '@/lib/api'
import { textoContratoCliente, contratoAceptado, clienteDebeAceptar, aceptarContratoCliente, identificadorDeSesion } from '@/lib/contratos'

export async function GET() {
  const user = await getClienteActivo()
  if (!user) return unauthorized()
  const [texto, aceptado, requerido] = await Promise.all([textoContratoCliente(), contratoAceptado(user.id), clienteDebeAceptar(user.id)])
  return ok({ texto, aceptado, requerido })
}

export async function POST(req: NextRequest) {
  const user = await getClienteActivo()
  if (!user) return unauthorized()
  const body = await req.json().catch(() => null) as { version?: unknown } | null
  if (!body || typeof body.version !== 'string') return err('Solicitud inválida')

  const ip = (req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? '').trim() || null
  const navegador = (req.headers.get('user-agent') ?? '').slice(0, 300) || null
  const r = await aceptarContratoCliente(user.id, body.version, { ip, navegador, sesion: await identificadorDeSesion() })
  if (!r.ok) return err(r.error, 409)
  return ok({ aceptado: true, yaAceptado: r.yaAceptado })
}
