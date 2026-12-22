import { NextRequest, NextResponse } from 'next/server'
import { cronAutorizado, latido } from '@/lib/cron'
import { avisarFamiliasSinResponsable } from '@/lib/cml-alerta'

// POST /api/cron/cml-sin-responsable
// Cada hora (minuto :25, después de la sincronización del CMC del minuto :10). Avisa una vez por cada familia nueva
// del CML que sigue sin responsable. Apagado mientras no exista CML_ALERTA_DESDE. Ver lib/cml-alerta.ts.
export async function POST(req: NextRequest) {
  if (!cronAutorizado(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  try {
    const r = await avisarFamiliasSinResponsable()
    await latido('cml-sin-responsable')
    return NextResponse.json({ ok: true, ...r })
  } catch (e) {
    // Sin latido: si el puente falla varias horas seguidas, el vigilante de crons avisa.
    console.error('[cron:cml-sin-responsable]', e instanceof Error ? e.message : 'error')
    return NextResponse.json({ ok: false }, { status: 502 })
  }
}
