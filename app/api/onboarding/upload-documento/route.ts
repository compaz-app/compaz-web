// POST /api/onboarding/upload-documento — sube la foto de la cédula o el certificado de antecedentes a un bucket PRIVADO.
// Se autoriza con el token de invitación del registro. Devuelve la ruta (no una URL): nadie puede abrir el archivo sin una firma del servidor.
// Revisa la calidad de las imágenes (borrosa, oscura, muy pequeña) y las rechaza con un mensaje que dice qué hacer; un PDF solo se comprueba que sea PDF.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { tipoImagenReal, limpiarImagen } from '@/lib/imagen'
import { BUCKET_DOCUMENTOS, carpetaPendiente } from '@/lib/verificacion-compita'
import { evaluarCalidad } from '@/lib/calidad-documento'
import { intentosActuales, sumarIntento, vencimientoIntentos } from '@/lib/limite'
import { explicarEspera } from '@/lib/esperas'
import { ok, err, errEspera } from '@/lib/api'

const MAX_BYTES = 8 * 1024 * 1024
export const MAX_SUBIDAS_HORA = 10
const VENTANA_MIN = 60
const esPdf = (b: Uint8Array) => b.length > 5 && String.fromCharCode(...b.slice(0, 5)) === '%PDF-'

export async function POST(req: NextRequest) {
  const fd = await req.formData().catch(() => null)
  const archivo = fd?.get('archivo') as File | null
  const tipo = fd?.get('tipo')
  const token = typeof fd?.get('token') === 'string' ? (fd!.get('token') as string) : ''
  if (!archivo || (tipo !== 'cedula' && tipo !== 'antecedentes')) return err('Solicitud inválida')
  if (!token) return err('Este enlace de registro no es válido o ya no tiene la invitación. Abre de nuevo el enlace que te enviaron.', 401)

  const admin = createAdminSupabase()
  const { data: tkn } = await admin.from('onboarding_tokens').select('id, expires_at, usado').eq('token', token).single()
  if (!tkn || tkn.usado || new Date(tkn.expires_at) < new Date()) return err('Esta invitación ya se usó o venció, por eso no podemos recibir el archivo. Pide una nueva al equipo.', 401)

  // Tope de subidas por invitación y hora (cuenta todos los intentos, también los rechazados por calidad)
  const clave = `docs:${carpetaPendiente(token)}`
  if (await intentosActuales(clave) >= MAX_SUBIDAS_HORA) {
    const fin = await vencimientoIntentos(clave)
    const desde = fin ? new Date(fin.getTime() - VENTANA_MIN * 60_000) : null
    return errEspera(explicarEspera('documentos_subidas', { desde, duracionMs: VENTANA_MIN * 60_000, max: MAX_SUBIDAS_HORA }))
  }
  await sumarIntento(clave, VENTANA_MIN)

  if (archivo.size > MAX_BYTES) return err('El archivo pesa demasiado. Toma la foto de nuevo o sube un PDF de menos de 8 MB.')

  const buf = Buffer.from(await archivo.arrayBuffer())
  let bytes: Uint8Array = buf
  let contentType = 'application/pdf'
  let ext = 'pdf'
  if (esPdf(buf)) {
    if (tipo === 'cedula') return err('La foto de la cédula debe ser una imagen (JPG, PNG o WebP).')
  } else if (tipoImagenReal(buf)) {
    const calidad = await evaluarCalidad(buf)
    if (!calidad.ok) return err(calidad.mensaje, 422)
    // Sin metadatos (GPS), girada y en WebP; se deja más grande que la foto de perfil para que la cédula se lea bien.
    const limpia = await limpiarImagen(buf, { maxLado: 2400, calidad: 88 })
    bytes = limpia.bytes; contentType = limpia.contentType; ext = limpia.ext
  } else {
    return err(tipo === 'cedula' ? 'Sube una imagen válida (JPG, PNG o WebP).' : 'Sube una imagen o un PDF válido.')
  }

  const ruta = `${carpetaPendiente(token)}/${tipo}-${Date.now()}.${ext}`
  const { error } = await admin.storage.from(BUCKET_DOCUMENTOS).upload(ruta, bytes, { contentType, upsert: false })
  if (error) { console.error('[onboarding/upload-documento]', error.message); return err('No se pudo subir el archivo. Intenta de nuevo.', 500) }
  return ok({ ruta })
}
