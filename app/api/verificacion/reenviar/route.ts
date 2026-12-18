// POST /api/verificacion/reenviar — el compita sube de nuevo UN documento con el enlace de un solo uso que le mandó el equipo.
// Misma revisión de calidad que la planilla. Al guardar, esa parte vuelve a «pendiente» para que el equipo la revise otra vez.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { BUCKET_DOCUMENTOS } from '@/lib/verificacion-compita'
import { prepararDocumento } from '@/lib/documento-subida'
import { leerEnlaceReenvio, reemplazarDocumento } from '@/lib/revision-verificacion'
import { intentosActuales, sumarIntento, vencimientoIntentos } from '@/lib/limite'
import { explicarEspera } from '@/lib/esperas'
import { ok, err, errEspera, serverError } from '@/lib/api'
import { createHash } from 'crypto'

const MAX_SUBIDAS_HORA = 10
const VENTANA_MIN = 60

// GET /api/verificacion/reenviar?token= — para la página: dice si el enlace sigue vigente y qué documento se pide.
export async function GET(req: NextRequest) {
  const e = await leerEnlaceReenvio(req.nextUrl.searchParams.get('token') ?? '')
  return ok(e ? { valido: true, documento: e.documento, nombre: e.nombre } : { valido: false })
}

export async function POST(req: NextRequest) {
  const fd = await req.formData().catch(() => null)
  const archivo = fd?.get('archivo') as File | null
  const token = typeof fd?.get('token') === 'string' ? (fd!.get('token') as string) : ''
  if (!archivo) return err('Solicitud inválida')
  const enlace = await leerEnlaceReenvio(token)
  if (!enlace) return err('Este enlace ya se usó o venció. Escríbenos y te mandamos uno nuevo.', 401)

  const clave = `docs:${createHash('sha256').update(token).digest('hex').slice(0, 32)}`
  if (await intentosActuales(clave) >= MAX_SUBIDAS_HORA) {
    const fin = await vencimientoIntentos(clave)
    const desde = fin ? new Date(fin.getTime() - VENTANA_MIN * 60_000) : null
    return errEspera(explicarEspera('documentos_subidas', { desde, duracionMs: VENTANA_MIN * 60_000, max: MAX_SUBIDAS_HORA }))
  }
  await sumarIntento(clave, VENTANA_MIN)

  const doc = await prepararDocumento(archivo, enlace.documento)
  if (!doc.ok) return err(doc.mensaje, doc.status)
  try {
    const ruta = `reenvios/${enlace.compita_id}/${enlace.documento}-${Date.now()}.${doc.ext}`
    const { error } = await createAdminSupabase().storage.from(BUCKET_DOCUMENTOS).upload(ruta, doc.bytes, { contentType: doc.contentType, upsert: false })
    if (error) { console.error('[verificacion/reenviar]', error.message); return err('No se pudo subir el archivo. Intenta de nuevo.', 500) }
    await reemplazarDocumento(token, enlace, ruta)
    return ok({ documento: enlace.documento, ruta })
  } catch (e) { return serverError(e) }
}
