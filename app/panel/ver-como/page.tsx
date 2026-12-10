// "Ver como…": el equipo busca a un cliente o a un compita y ve el sistema desde su lado, solo lectura. Búsqueda en la dirección (?q=).
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { actorDePagina, puede } from '@/lib/permisos'
import { buscarPersonas, limpiarBusqueda } from '@/lib/panel-ver-como'
import InfoBoton from '@/components/ui/InfoBoton'

export default async function VerComoPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAuth()
  const actor = await actorDePagina()
  if (!actor || !puede(actor, 'monitorear')) redirect('/panel')
  const sp = await searchParams
  const q = limpiarBusqueda(sp.q)
  const filas = await buscarPersonas(q)
  return (
    <main className="min-h-screen bg-fondo-lavanda px-4 pb-16 pt-4">
      <div className="mx-auto max-w-[640px] space-y-3">
        <Link href="/panel?sec=mas" className="text-sm font-bold text-morado-profundo">← Volver al panel</Link>
        <h1 className="text-xl font-extrabold text-morado-profundo">Ver como…</h1>
        <p className="text-sm text-texto-medio">Busca a un cliente o a un compita para ver lo que ve. Solo lectura, sin teléfonos ni correos.</p>
        <form method="get" className="flex items-center gap-2">
          <input name="q" defaultValue={q} placeholder="Nombre (mínimo 2 letras)" aria-label="Buscar por nombre" className="min-h-10 flex-1 rounded-xl border border-borde bg-blanco px-3 text-sm" />
          <button type="submit" className="min-h-10 rounded-xl bg-naranja px-4 text-sm font-bold text-blanco">Buscar</button>
          <InfoBoton que="Buscar" texto="Busca por nombre entre clientes y compitas. Abrir un resultado queda anotado en el registro de accesos." />
        </form>
        {q && filas.length === 0 && <p className="text-sm text-texto-medio">Nadie coincide con «{q}».</p>}
        <Link prefetch={false} href="/panel/ver-como/mapa" className="inline-block text-sm font-bold text-morado-profundo">Mapa del sistema: todas las pantallas por quién las ve ›</Link>
        <Link prefetch={false} href="/panel/ver-como/errores" className="block text-sm font-bold text-morado-profundo">Revisar errores: procesos caídos y avisos fallidos ›</Link>
        <ul className="space-y-2">
          {filas.map((f) => (
            <li key={`${f.tipo}:${f.id}`}>
              <Link prefetch={false} href={f.tipo === 'cliente' ? `/portal?preview=${f.id}` : `/panel/ver-como/compita/${f.id}`} className="block rounded-xl border border-borde bg-blanco p-3 hover:bg-lavanda-sutil">
                <span className="flex items-center gap-2 text-base font-extrabold">{f.nombre}
                  <span className="rounded-md bg-fondo-claro px-2 py-0.5 text-xs font-bold text-texto-medio">{f.tipo === 'cliente' ? 'Cliente' : 'Compita'}</span>
                  {f.demo && <span className="rounded-md bg-fondo-claro px-2 py-0.5 text-xs font-bold text-texto-medio">Demostración</span>}
                  <span aria-hidden className="ml-auto text-texto-sutil">›</span></span>
                <span className="mt-1 block text-sm text-texto-medio">{[f.zona, f.detalle].filter(Boolean).join(' · ')}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
