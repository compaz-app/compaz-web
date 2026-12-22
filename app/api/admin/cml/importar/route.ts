import { err, ok } from '@/lib/api'
import { ErrorPuenteCml } from '@/lib/cml-hoja'
import { ErrorImportacionCml, importarHojaCml } from '@/lib/cml-importar'
import { requierePermiso } from '@/lib/permisos'

// POST /api/admin/cml/importar { ejecutar?: boolean, responsablePorDefecto?: string } — solo raíz, con confirmación reciente
// del segundo factor. Copia única de la hoja 02 y su historial a Supabase (lib/cml-importar.ts).
// Sin ejecutar:true es un ensayo: lee la hoja y devuelve el plan (cuántos leads, qué se corrige, qué está bloqueado) sin escribir.
// Repetible: lo que ya está copiado no se toca. Ver docs/cml/cambio-a-supabase.md.

const hoyNY = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }).format(new Date())

export async function POST(req: Request) {
  const acceso = await requierePermiso('raiz', { peligrosa: true })
  if (!acceso.ok) return acceso.res
  const b = (await req.json().catch(() => ({}))) as { ejecutar?: unknown; responsablePorDefecto?: unknown } | null
  const responsablePorDefecto = typeof b?.responsablePorDefecto === 'string' && b.responsablePorDefecto.trim() ? b.responsablePorDefecto.trim() : undefined
  try {
    return ok(await importarHojaCml({ ejecutar: b?.ejecutar === true, hoy: hoyNY(), responsablePorDefecto }))
  } catch (e) {
    if (e instanceof ErrorImportacionCml) {
      console.error('[CML importar]', JSON.stringify({ tipo: e.tipo, mensaje: e.message.slice(0, 200) }))
      return err(e.message, e.tipo === 'escritura' || e.tipo === 'lectura' ? 502 : 409)
    }
    console.error('[CML importar]', JSON.stringify({ nombre: e instanceof Error ? e.name : 'desconocido', fase: e instanceof ErrorPuenteCml ? e.fase : undefined }))
    return err('No se pudo leer la hoja del Centro de Mando.', 502)
  }
}
