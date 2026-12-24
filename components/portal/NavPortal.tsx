import Link from 'next/link'
import { PESTANAS, type PestanaPortal } from '@/lib/portal-secciones'

// El menú del portal: arriba como pestañas en escritorio y abajo como barra en el teléfono (la barra inferior es un patrón de móvil).
// La pestaña vive en la dirección (?sec=) y la vista previa del equipo (?preview=) se conserva al cambiar de pestaña.
export default function NavPortal({ actual, preview, insignias = {} }: { /** null = ninguna (la pantalla de Ayuda). */ actual: PestanaPortal | null; preview?: string | null; insignias?: Partial<Record<PestanaPortal, number>> }) {
  const href = (id: PestanaPortal) => `/portal?${new URLSearchParams({ ...(id === 'inicio' ? {} : { sec: id }), ...(preview ? { preview } : {}) }).toString()}`.replace(/\?$/, '')
  const item = (id: PestanaPortal, texto: string, clases: string) => (
    <Link key={id} href={href(id)} aria-current={actual === id ? 'page' : undefined} className={`${clases} ${actual === id ? 'font-extrabold' : 'font-bold'}`}><span className="relative">{texto}{(insignias[id] ?? 0) > 0 && <span role="status" aria-label={`${insignias[id]} mensajes sin leer`} className="absolute -right-5 -top-2 inline-flex min-w-5 items-center justify-center rounded-full bg-rojo px-1.5 text-[11px] font-extrabold leading-5 text-blanco">{(insignias[id] ?? 0) > 99 ? '99+' : insignias[id]}</span>}</span></Link>
  )
  return (
    <>
      <nav aria-label="Secciones del portal" className="hidden gap-1 rounded-2xl border border-borde bg-blanco p-1 lg:flex">
        {PESTANAS.map((p) => item(p.id, p.texto, `flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl text-base ${actual === p.id ? 'bg-morado-medio text-blanco' : 'text-morado-claro hover:bg-fondo-claro'}`))}
      </nav>
      {/* El fondo blanco sigue por debajo de la barra: en iPhone, Safari deja ver la página bajo su barra flotante y el menú quedaba atravesado. */}
      <nav aria-label="Secciones del portal" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-borde bg-blanco pb-[env(safe-area-inset-bottom)] after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-40 after:bg-blanco lg:hidden [[data-teclado=abierto]_&]:hidden">
        {PESTANAS.map((p) => item(p.id, p.texto, `flex min-h-14 flex-col items-center justify-center text-xs ${actual === p.id ? 'text-naranja-oscuro' : 'text-morado-claro'}`))}
      </nav>
    </>
  )
}
