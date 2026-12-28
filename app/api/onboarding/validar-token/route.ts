import { NextRequest, NextResponse } from 'next/server'
import { leerInvitacion } from '@/lib/inscripcion-cmc'

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token) return NextResponse.json({ valido: false })

  const r = await leerInvitacion(token)
  if (!r) return NextResponse.json({ valido: false })
  if (r.inv.usado) return NextResponse.json({ valido: false })
  if (new Date(r.inv.expires_at) < new Date()) return NextResponse.json({ valido: false })

  // Si la invitación es de un compita del CMC, se devuelve su nombre y correo para precargar el formulario.
  return NextResponse.json({ valido: true, precarga: r.precarga, vence: r.inv.expires_at })
}
