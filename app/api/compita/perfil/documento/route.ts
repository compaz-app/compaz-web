// POST /api/compita/perfil/documento — el compita sube de nuevo UN documento (cédula o antecedentes) desde «Mi perfil» cuando el equipo marcó un problema.
// Se autoriza con el enlace de «Mi perfil» (token) y NO lo gasta: subir un documento no es guardar el perfil. Solo acepta un documento que esté marcado con problema.
// Misma revisión de calidad que la planilla (lib/documento-subida.ts). Al guardar, esa parte vuelve a «pendiente» y el equipo recibe una tarea en la Bandeja.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { validarTokenPerfil } from '@/lib/compita-tokens'
import { BUCKET_DOCUMENTOS } from '@/lib/verificacion-compita'
import { prepararDocumento } from '@/lib/documento-subida'
import { documentosPorCorregir, esDocumento, recibirDocumento } from '@/lib/revision-verificacion'
import { intentosActuales, sumarIntento, vencimientoIntentos } from '@/lib/limite'
import { explicarEspera } from '@/lib/esperas'
import { ok, err, errEspera, serverError } from '@/lib/api'

const MAX_SUBIDAS_HORA = 10
const VENTANA_MIN = 60

export async function POST(req: NextRequest) {
  const fd = await req.formData().catch(() => null)
  const archivo = fd?.get('archivo') as File | null
  const tipo = fd?.get('tipo')
  const token = typeof fd?.get('token') === 'string' ? (fd!.get('token') as string) : ''
  if (!archivo || !esDocumento(tipo)) return err('Solicitud inválida')
  const compitaId = token ? await validarTokenPerfil(token) : null
  if (!compitaId) return err('Tu enlace de perfil venció. Escribe /perfil en Telegram y te mandamos uno nuevo.', 401)

  const pendientes = await documentosPorCorregir(compitaId)
  if (!pendientes.some((p) => p.documento === tipo)) return err('Ese documento ya no está pendiente. Recarga la página.', 409)

  const clave = `docs:perfil:${compitaId}`
  if (await intentosActuales(clave) >= MAX_SUBIDAS_HORA) {
    const fin = await vencimientoIntentos(clave)
    const desde = fin ? new Date(fin.getTime() - VENTANA_MIN * 60_000) : null
    return errEspera(explicarEspera('documentos_subidas', { desde, duracionMs: VENTANA_MIN * 60_000, max: MAX_SUBIDAS_HORA }))
  }
  await sumarIntento(clave, VENTANA_MIN)

  const doc = await prepararDocumento(archivo, tipo)
  if (!doc.ok) return err(doc.mensaje, doc.status)
  try {
    const ruta = `reenvios/${compitaId}/${tipo}-${Date.now()}.${doc.ext}`
    const { error } = await createAdminSupabase().storage.from(BUCKET_DOCUMENTOS).upload(ruta, doc.bytes, { contentType: doc.contentType, upsert: false })
    if (error) { console.error('[compita/perfil/documento]', error.message); return err('No se pudo subir el archivo. Intenta de nuevo.', 500) }
    await recibirDocumento(compitaId, tipo, ruta)
    return ok({ documento: tipo, ruta })
  } catch (e) { return serverError(e) }
}
