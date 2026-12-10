import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { leerVerificacion } from '@/lib/verificacion-compita'
import { ok, err, notFound, serverError } from '@/lib/api'

// GET /api/admin/verificacion-compita?id=<compita_id> — datos de verificación y enlaces firmados (5 min) a la cédula y los antecedentes.
// Solo administrador raíz: son documentos de identidad. Los enlaces caducan solos y nunca se guardan.
export async function GET(req: NextRequest) {
  const g = await requierePermiso('raiz'); if (!g.ok) return g.res
  const id = req.nextUrl.searchParams.get('id') ?? ''
  if (!/^[0-9a-f-]{36}$/i.test(id)) return err('Falta el id del compita')
  try {
    const v = await leerVerificacion(id)
    return v ? ok(v) : notFound('Este compita no tiene verificación (se registró antes de pedirla).')
  } catch (e) { return serverError(e) }
}
