// /api/acuerdo: el acuerdo de vinculación del compita, con enlace firmado (sin sesión: el compita entra por Telegram).
// GET ?t=<token>: el texto vigente y si ya lo aceptó. POST { t, version }: lo acepta.
// El token lo firma el servidor (lib/links.ts) y vence a los 7 días; el equipo puede mandar otro desde Más, Contratos.
import { NextRequest } from 'next/server'
import { ok, err } from '@/lib/api'
import { compitaParaAcuerdo, textoAcuerdoCompita, acuerdoCompitaAceptado, acuerdoRequerido, aceptarAcuerdoCompita } from '@/lib/contratos'

const ENLACE_VENCIDO = 'Este enlace ya no sirve. Pide uno nuevo al equipo de Compaz en hola@micompaz.com.'

export async function GET(req: NextRequest) {
  const c = await compitaParaAcuerdo(req.nextUrl.searchParams.get('t'))
  if (!c) return err(ENLACE_VENCIDO, 410)
  const [texto, aceptado] = await Promise.all([textoAcuerdoCompita(), acuerdoCompitaAceptado(c.id)])
  return ok({ texto, aceptado, requerido: acuerdoRequerido({ acuerdo_exento: c.exento }) })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null) as { t?: unknown; version?: unknown } | null
  if (!body || typeof body.version !== 'string') return err('Solicitud inválida')
  const c = await compitaParaAcuerdo(body.t)
  if (!c) return err(ENLACE_VENCIDO, 410)
  const ip = (req.headers.get('x-nf-client-connection-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? '').trim() || null
  const navegador = (req.headers.get('user-agent') ?? '').slice(0, 300) || null
  // Sin sesión de Supabase: la constancia lleva un identificador del enlace (los últimos caracteres de su firma), no el enlace entero.
  const sesion = typeof body.t === 'string' ? `enlace:${body.t.slice(-8)}` : null
  const r = await aceptarAcuerdoCompita(c.id, body.version, { ip, navegador, sesion })
  if (!r.ok) return err(r.error, 409)
  return ok({ aceptado: true, yaAceptado: r.yaAceptado })
}
