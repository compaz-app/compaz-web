// Vista previa de la planilla de inscripción del compita, para el equipo: se ve y se prueba completa, pero no sube ni registra nada.
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { actorDePagina, puede } from '@/lib/permisos'
import FormularioInscripcion from '@/components/onboarding/FormularioInscripcion'

export default async function VistaPreviaInscripcionPage() {
  await requireAuth()
  const actor = await actorDePagina()
  if (!actor || !puede(actor, 'monitorear')) redirect('/panel')
  return (
    <>
      <div className="bg-naranja px-4 py-2 text-center text-sm font-bold text-blanco">
        Vista previa del equipo: no se sube ni se registra nada.{' '}
        <Link href="/panel/ver-como" className="underline">Volver a Ver como…</Link>
      </div>
      <FormularioInscripcion vistaPrevia />
    </>
  )
}
