// Procesa un documento de identidad subido (cédula o antecedentes): tamaño, tipo real, calidad de la imagen y limpieza de metadatos.
// Lo comparten la planilla (/api/onboarding/upload-documento) y el reenvío de un documento (/api/verificacion/reenviar).
import { tipoImagenReal, limpiarImagen } from '@/lib/imagen'
import { evaluarCalidad } from '@/lib/calidad-documento'

export const MAX_BYTES_DOCUMENTO = 8 * 1024 * 1024
const esPdf = (b: Uint8Array) => b.length > 5 && String.fromCharCode(...b.slice(0, 5)) === '%PDF-'

export type DocumentoPreparado =
  | { ok: true; bytes: Uint8Array; contentType: string; ext: string }
  | { ok: false; mensaje: string; status: number }

export async function prepararDocumento(archivo: File, tipo: 'cedula' | 'antecedentes'): Promise<DocumentoPreparado> {
  if (archivo.size > MAX_BYTES_DOCUMENTO) return { ok: false, status: 400, mensaje: 'El archivo pesa demasiado. Toma la foto de nuevo o sube un PDF de menos de 8 MB.' }
  const buf = Buffer.from(await archivo.arrayBuffer())
  if (esPdf(buf)) {
    if (tipo === 'cedula') return { ok: false, status: 400, mensaje: 'La foto de la cédula debe ser una imagen (JPG, PNG o WebP).' }
    return { ok: true, bytes: buf, contentType: 'application/pdf', ext: 'pdf' }
  }
  if (tipoImagenReal(buf)) {
    const calidad = await evaluarCalidad(buf)
    if (!calidad.ok) return { ok: false, status: 422, mensaje: calidad.mensaje }
    // Sin metadatos (GPS), girada y en WebP; se deja más grande que la foto de perfil para que la cédula se lea bien.
    const limpia = await limpiarImagen(buf, { maxLado: 2400, calidad: 88 })
    return { ok: true, bytes: limpia.bytes, contentType: limpia.contentType, ext: limpia.ext }
  }
  return { ok: false, status: 400, mensaje: tipo === 'cedula' ? 'Sube una imagen válida (JPG, PNG o WebP).' : 'Sube una imagen o un PDF válido.' }
}
