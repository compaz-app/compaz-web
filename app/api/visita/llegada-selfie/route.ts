// POST /api/visita/llegada-selfie — el compita sube la selfie con la fachada, tomada con la cámara en vivo desde su enlace de un solo uso.
// Se autoriza SOLO con ese enlace (token). Si la foto no se pudo guardar, el enlace se devuelve para que repita. El compita sigue luego en Telegram.
import { NextRequest } from 'next/server'
import { tipoImagenReal } from '@/lib/imagen'
import { registrarLlegada } from '@/lib/llegada'
import { gastarEnlaceSelfie, liberarEnlaceSelfie, seguirEnTelegram } from '@/lib/llegada-selfie'
import { ok, err } from '@/lib/api'

const MAX_BYTES = 8 * 1024 * 1024

export async function POST(req: NextRequest) {
  const fd = await req.formData().catch(() => null)
  const token = typeof fd?.get('token') === 'string' ? (fd!.get('token') as string) : ''
  const archivo = fd?.get('foto')
  if (!token || !(archivo instanceof Blob)) return err('Solicitud inválida')
  if (archivo.size === 0 || archivo.size > MAX_BYTES) return err('La foto no es válida. Tómala de nuevo.')
  const bytes = new Uint8Array(await archivo.arrayBuffer())
  const tipo = tipoImagenReal(bytes)
  if (!tipo) return err('Eso no parece una foto. Tómala de nuevo con la cámara.')

  const t = await gastarEnlaceSelfie(token)
  if (!t) return err('Este enlace ya se usó o venció. Toca de nuevo «Iniciar visita» en Telegram para recibir uno nuevo.', 410)
  const r = await registrarLlegada({ visitaId: t.visitaId, compitaId: t.compitaId, bytes, contentType: tipo })
  if (!r.ok) {
    if (r.motivo === 'foto') { await liberarEnlaceSelfie(token); return err('No pudimos guardar la foto. Inténtalo de nuevo.', 500) }
    return err('Esa visita ya no está esperándote.', 409)
  }
  await seguirEnTelegram(t.compitaId, t.visitaId)
  return ok({ registrada: true })
}
