// POST /api/onboarding/upload-documento — sube la foto de la cédula o el certificado de antecedentes a un bucket PRIVADO.
// Se autoriza con el token de invitación del registro. Devuelve la ruta (no una URL): nadie puede abrir el archivo sin una firma del servidor.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { tipoImagenReal, limpiarImagen } from '@/lib/imagen'
import { BUCKET_DOCUMENTOS, carpetaPendiente } from '@/lib/verificacion-compita'
import { ok, err } from '@/lib/api'

const MAX_BYTES = 8 * 1024 * 1024
const esPdf = (b: Uint8Array) => b.length > 5 && String.fromCharCode(...b.slice(0, 5)) === '%PDF-'

export async function POST(req: NextRequest) {
  const fd = await req.formData().catch(() => null)
  const archivo = fd?.get('archivo') as File | null
  const tipo = fd?.get('tipo')
  const token = typeof fd?.get('token') === 'string' ? (fd!.get('token') as string) : ''
  if (!archivo || (tipo !== 'cedula' && tipo !== 'antecedentes')) return err('Solicitud inválida')
  if (!token) return err('No autorizado', 401)

  const admin = createAdminSupabase()
  const { data: tkn } = await admin.from('onboarding_tokens').select('id, expires_at, usado').eq('token', token).single()
  if (!tkn || tkn.usado || new Date(tkn.expires_at) < new Date()) return err('Token inválido', 401)
  if (archivo.size > MAX_BYTES) return err('El archivo no puede superar 8 MB')

  const buf = Buffer.from(await archivo.arrayBuffer())
  let bytes: Uint8Array = buf
  let contentType = 'application/pdf'
  let ext = 'pdf'
  if (esPdf(buf)) {
    if (tipo === 'cedula') return err('La foto de la cédula debe ser una imagen (JPG, PNG o WebP).')
  } else if (tipoImagenReal(buf)) {
    // Sin metadatos (GPS), girada y en WebP; se deja más grande que la foto de perfil para que la cédula se lea bien.
    const limpia = await limpiarImagen(buf, { maxLado: 2200, calidad: 85 })
    bytes = limpia.bytes; contentType = limpia.contentType; ext = limpia.ext
  } else {
    return err(tipo === 'cedula' ? 'Sube una imagen válida (JPG, PNG o WebP).' : 'Sube una imagen o un PDF válido.')
  }

  const ruta = `${carpetaPendiente(token)}/${tipo}-${Date.now()}.${ext}`
  const { error } = await admin.storage.from(BUCKET_DOCUMENTOS).upload(ruta, bytes, { contentType, upsert: false })
  if (error) { console.error('[onboarding/upload-documento]', error.message); return err('No se pudo subir el archivo. Intenta de nuevo.', 500) }
  return ok({ ruta })
}
