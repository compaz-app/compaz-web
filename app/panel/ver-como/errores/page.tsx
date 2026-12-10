// Revisar errores: solo lo que falló (procesos que dejaron de correr y avisos fallidos agrupados por tipo). Lo demás está en Más, Estado del sistema.
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { actorDePagina, puede } from '@/lib/permisos'
import { estadoDelSistema } from '@/lib/panel-estado'
import BotonReintentar from '@/components/panel/mas/BotonReintentar'
import InfoBoton from '@/components/ui/InfoBoton'

export default async function ErroresPage() {
  await requireAuth()
  const actor = await actorDePagina()
  if (!actor || !puede(actor, 'monitorear')) redirect('/panel')
  const puedeReintentar = puede(actor, 'atender')
  const e = await estadoDelSistema(Date.now(), actor)
  const caidos = e.procesos.filter((p) => p.estado === 'caido')
  const grupos = new Map<string, typeof e.ultimosFallidos>()
  for (const a of e.ultimosFallidos) grupos.set(a.plantilla, [...(grupos.get(a.plantilla) ?? []), a])
  const sinErrores = caidos.length === 0 && e.fallidos === 0
  return (
    <main className="min-h-screen bg-fondo-lavanda px-4 pb-16 pt-4">
      <div className="mx-auto max-w-[640px] space-y-3">
        <Link href="/panel/ver-como" className="text-sm font-bold text-morado-profundo">← Volver a Ver como…</Link>
        <div className="flex items-center gap-1"><h1 className="text-xl font-extrabold text-morado-profundo">Revisar errores</h1>
          <InfoBoton que="Qué muestra esta pantalla" texto="Solo lo que falló: procesos automáticos que dejaron de correr y avisos que no se pudieron enviar. Si todo va bien, aparece vacía. El resto del estado está en Más, Estado del sistema." /></div>
        {sinErrores && <p className="rounded-xl border border-borde bg-blanco px-3 py-2 text-sm text-texto-medio">Todo en orden: no hay procesos caídos ni avisos fallidos.</p>}
        {caidos.length > 0 && (
          <section className="rounded-xl border border-borde bg-blanco p-3">
            <h2 className="text-sm font-extrabold">Procesos que dejaron de correr ({caidos.length})</h2>
            <ul className="mt-1 space-y-1 text-sm">{caidos.map((p) => <li key={p.nombre}>{p.nombre} · debería correr cada {p.cadaMin} min · última señal: {p.ultimo ? new Date(p.ultimo).toLocaleString('es-VE') : 'ninguna'}</li>)}</ul>
          </section>
        )}
        {[...grupos.entries()].map(([plantilla, filas]) => (
          <section key={plantilla} className="rounded-xl border border-borde bg-blanco p-3">
            <h2 className="text-sm font-extrabold">{plantilla} ({filas.length})</h2>
            <ul className="mt-1 divide-y divide-borde">
              {filas.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3 py-2 text-sm">
                  <div className="min-w-0"><span className="text-xs text-texto-sutil">{a.canal} · {a.intentos} {a.intentos === 1 ? 'intento' : 'intentos'}</span>
                    <p className="text-xs text-texto-medio [overflow-wrap:anywhere]">{a.error ?? 'Sin detalle del error.'}</p></div>
                  {puedeReintentar && <BotonReintentar avisoId={a.id} />}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {e.fallidos > e.ultimosFallidos.length && <p className="text-xs text-texto-sutil">Se muestran los más recientes. En total hay {e.fallidos} avisos fallidos; la lista completa está en Más, Avisos enviados.</p>}
      </div>
    </main>
  )
}
