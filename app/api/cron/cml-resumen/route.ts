import { NextRequest, NextResponse } from 'next/server'
import { cronAutorizado, latido } from '@/lib/cron'
import { enviarResumenCml } from '@/lib/cml-resumen'

// POST /api/cron/cml-resumen
// Una vez al día (8 am de Nueva York): resumen del CML de familias al chat del administrador. Apagado salvo CML_RESUMEN_DIARIO=activo.
export async function POST(req: NextRequest) {
  if (!cronAutorizado(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const r = await enviarResumenCml()
    await latido('cml-resumen')
    return NextResponse.json({ ok: true, ...r })
  } catch (e) {
    console.error('[CML resumen]', e instanceof Error ? e.message.slice(0, 200) : 'desconocido')
    return NextResponse.json({ ok: false, error: 'No se pudo leer el CML' }, { status: 502 })
  }
}
