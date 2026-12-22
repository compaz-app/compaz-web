// Vista previa del acuerdo del compita, tal como lo ve él desde su enlace. No guarda ninguna aceptación.
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { actorDePagina, puede } from '@/lib/permisos'
import { textoAcuerdoCompita } from '@/lib/contratos'
import VistaPrevia from './VistaPrevia'

export default async function VistaAcuerdoPage() {
  await requireAuth()
  const actor = await actorDePagina()
  if (!actor || !puede(actor, 'monitorear')) redirect('/panel')
  const texto = await textoAcuerdoCompita()
  return (
    <div className="min-h-screen bg-fondo-lavanda">
      <div className="mx-auto max-w-2xl px-4 pt-4">
        <Link href="/panel/ver-como/mapa" className="text-sm font-bold text-morado-profundo">← Volver al mapa</Link>
        <p className="mt-2 text-sm text-texto-medio">Vista previa: así lo ve el compita. Aquí no se guarda nada.</p>
      </div>
      <VistaPrevia texto={texto} />
    </div>
  )
}
