// Vista de solo lectura de un compita para el equipo: su perfil público y su trabajo reciente. Sin teléfono, correo ni chat. Queda anotada.
import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { requireAuth } from '@/lib/auth'
import { actorDePagina, puede } from '@/lib/permisos'
import { cargarVistaCompita } from '@/lib/panel-ver-como'
import { registrarAcceso } from '@/lib/alertas-admin'
import { ventanaVigente, marcarVentana } from '@/lib/cron'
import PerfilPublicoCompita from '@/components/ui/PerfilPublicoCompita'
import type { Compita } from '@/types'

const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-VE', { day: 'numeric', month: 'short' })

export default async function VerComoCompitaPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAuth()
  const actor = await actorDePagina()
  if (!actor || !puede(actor, 'monitorear')) redirect('/panel')
  const { id } = await params
  if (!/^[0-9a-zA-Z-]{8,64}$/.test(id)) notFound()
  const v = await cargarVistaCompita(id)
  if (!v) notFound()
  const nombre = [v.perfil.nombre, v.perfil.apellido].filter(Boolean).join(' ') || 'Compita'
  // Una anotación cada 30 minutos por persona y compita; si no se puede anotar, no se muestra.
  const clave = `preview_acceso:${session.user.id}:${id}`
  const anotado = (await ventanaVigente(clave, 30 * 60_000)) || await registrarAcceso(`${session.user.email} abrió la vista de solo lectura del compita ${nombre}`, { categoria: 'acceso_contacto', entidad: { tipo: 'compita', id, nombre } })
  if (!anotado) redirect('/panel')
  await marcarVentana(clave)
  return (
    <main className="min-h-screen bg-fondo-lavanda px-4 pb-16 pt-4">
      <div className="mx-auto max-w-[560px] space-y-3">
        <Link href="/panel/ver-como" className="text-sm font-bold text-morado-profundo">← Volver a la búsqueda</Link>
        <p className="text-[13px] text-texto-medio">Vista de solo lectura de {nombre}. Telegram: {v.telegramVinculado ? 'vinculado' : 'sin vincular'}. Sin teléfono ni correo.</p>
        <div className="rounded-3xl bg-fondo-claro p-7"><PerfilPublicoCompita compita={v.perfil as unknown as Compita} /></div>
        <section className="rounded-xl border border-borde bg-blanco p-3">
          <h2 className="text-sm font-extrabold">Solicitudes recientes</h2>
          {v.solicitudes.length === 0 ? <p className="mt-1 text-sm text-texto-medio">Ninguna.</p> : (
            <ul className="mt-1 space-y-1 text-sm">{v.solicitudes.map((s) => <li key={s.id}>{s.cliente} · {s.estado} · {fecha(s.fecha)}</li>)}</ul>
          )}
        </section>
        <section className="rounded-xl border border-borde bg-blanco p-3">
          <h2 className="text-sm font-extrabold">Visitas recientes</h2>
          {v.visitas.length === 0 ? <p className="mt-1 text-sm text-texto-medio">Ninguna.</p> : (
            <ul className="mt-1 space-y-1 text-sm">{v.visitas.map((x) => <li key={x.id}>{x.estado} · {fecha(x.fecha)}</li>)}</ul>
          )}
        </section>
      </div>
    </main>
  )
}
