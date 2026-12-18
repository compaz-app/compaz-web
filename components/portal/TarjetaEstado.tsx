import Boton from '@/components/ui/base/Boton'
import Tarjeta from '@/components/ui/base/Tarjeta'
import AccionPortal from '@/components/portal/AccionPortal'
import VerificarLlegada from '@/components/portal/VerificarLlegada'
import { type BotonPortal, type TarjetaPortal } from '@/lib/portal-estados'

// La tarjeta del estado actual del cliente: qué pasa, qué espera de él y un botón principal (a lo sumo uno más). Todo botón lleva su ⓘ.
// Los destinos que son una RUTA son enlaces; los que son una ACCIÓN (avisar el pago, confirmar el inicio...) ejecutan la llamada real (AccionPortal).
const TONO = { accion: 'destacada', espera: 'neutro', alerta: 'alerta' } as const

function BotonDelPortal({ b, principal, tono, visitaId, solicitudId, estado, vistaPrevia }: { b: BotonPortal; principal: boolean; tono: TarjetaPortal['tono']; visitaId?: string; solicitudId?: string; estado?: string; vistaPrevia?: boolean }) {
  const variante = principal ? (tono === 'espera' ? 'secundario' : 'primario') : 'secundario'
  if ('ruta' in b.destino) return <Boton href={b.destino.ruta} variante={variante} info={b.info}>{b.texto}</Boton>
  // El equipo mira el portal de un cliente: ahí los botones de acción NO se ejecutan (actuarían con la sesión del equipo, no con la del cliente).
  if (vistaPrevia) return <Boton variante={variante} disabled info={`${b.info} (En la vista previa del equipo no se ejecuta.)`}>{b.texto}</Boton>
  return <AccionPortal accion={b.destino.accion} texto={b.texto} info={b.info} variante={variante} visitaId={visitaId} solicitudId={solicitudId} estado={estado} />
}

export default function TarjetaEstado({ tarjeta, compita, visitaId, solicitudId, estado, vistaPrevia }: { tarjeta: TarjetaPortal; compita?: string | null; visitaId?: string; solicitudId?: string; estado?: string; vistaPrevia?: boolean }) {
  return (
    <Tarjeta tono={TONO[tarjeta.tono]}>
      {compita && (
        <div className="mb-3 flex items-center gap-3 [@media(max-height:759px)]:mb-2">
          <div aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-morado-medio text-xl font-extrabold text-blanco [@media(max-height:759px)]:h-10 [@media(max-height:759px)]:w-10 [@media(max-height:759px)]:text-base">{compita[0]?.toUpperCase()}</div>
          <div><div className="text-sm text-morado-sutil">Tu compita</div><div className="font-extrabold text-morado-profundo">{compita}</div></div>
        </div>
      )}
      <h2 className="text-[length:clamp(1.25rem,5.6vw,1.5rem)] font-extrabold leading-tight text-morado-profundo">{tarjeta.titulo}</h2>
      <p className="mt-2 text-[length:clamp(1rem,4.6vw,1.125rem)] leading-snug text-morado-claro">{tarjeta.texto}</p>
      {tarjeta.luego && <p className="mt-2 text-sm font-bold text-morado-sutil">{tarjeta.luego}</p>}
      {/* La selfie se pide solo al cliente real: el endpoint la sirve únicamente al dueño de la visita, no al equipo en vista previa. */}
      {estado === 'compita_llego' && !vistaPrevia && <VerificarLlegada nombre={compita} />}
      {estado === 'nadie_abre' && !vistaPrevia && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/api/visita/llegada-foto" alt="Selfie que se tomó tu compita al llegar, con la fachada detrás" className="mt-4 max-h-72 w-full rounded-2xl object-cover" />
      )}
      {(tarjeta.principal || tarjeta.secundario) && (
        <div className="mt-5 grid gap-3 [@media(max-height:759px)]:mt-4 [@media(max-height:759px)]:gap-2">
          {tarjeta.principal && <BotonDelPortal b={tarjeta.principal} principal tono={tarjeta.tono} visitaId={visitaId} solicitudId={solicitudId} estado={estado} vistaPrevia={vistaPrevia} />}
          {tarjeta.secundario && <BotonDelPortal b={tarjeta.secundario} principal={false} tono={tarjeta.tono} visitaId={visitaId} solicitudId={solicitudId} estado={estado} vistaPrevia={vistaPrevia} />}
        </div>
      )}
    </Tarjeta>
  )
}
