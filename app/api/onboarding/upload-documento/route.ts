// POST /api/onboarding/upload-documento — sube la foto de la cédula o el certificado de antecedentes a un bucket PRIVADO.
// Se autoriza con el token de invitación del registro. Devuelve la ruta (no una URL): nadie puede abrir el archivo sin una firma del servidor.
// Revisa la calidad de las imágenes (borrosa, oscura, muy pequeña) y las rechaza con un mensaje que dice qué hacer; un PDF solo se comprueba que sea PDF.
import { NextRequest } from 'next/server'
import { createAdminSupabase } from '@/lib/supabase-server'
import { prepararDocumento } from '@/lib/documento-subida'
import { BUCKET_DOCUMENTOS, carpetaPendiente } from '@/lib/verificacion-compita'
import { intentosActuales, sumarIntento, vencimientoIntentos } from '@/lib/limite'
import { explicarEspera } from '@/lib/esperas'
import { ok, err, errEspera } from '@/lib/api'

export const MAX_SUBIDAS_HORA = 10
const VENTANA_MIN = 60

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

  const doc = await prepararDocumento(archivo, tipo)
  if (!doc.ok) return err(doc.mensaje, doc.status)
  const { bytes, contentType, ext } = doc

  const ruta = `${carpetaPendiente(token)}/${tipo}-${Date.now()}.${ext}`
  const { error } = await admin.storage.from(BUCKET_DOCUMENTOS).upload(ruta, bytes, { contentType, upsert: false })
  if (error) { console.error('[onboarding/upload-documento]', error.message); return err('No se pudo subir el archivo. Intenta de nuevo.', 500) }
  return ok({ ruta })
}
