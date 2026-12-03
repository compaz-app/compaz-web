import Link from 'next/link'
import InfoBoton from '@/components/ui/InfoBoton'
import { CLASE_LISTA, clasesChip } from '@/components/panel/ui'
import EnviarAcuerdo from '@/components/panel/mas/EnviarAcuerdo'
import { filtrarContratos, contarContratos, type DatosContratos } from '@/lib/panel-contratos-tipos'
import type { VerContratos, TipoContrato, EstadoContrato } from '@/lib/panel-contratos-tipos'
import { cuandoLinea } from '@/lib/panel-personas-tipos'

type Enlace = (cambios: Record<string, string | null>) => string
const ETIQUETA: Record<EstadoContrato, string> = { aceptado: 'Aceptó', pendiente: 'Sin aceptar', desactualizado: 'Aceptó una versión anterior', exento: 'No le toca' }
const CLASE: Record<EstadoContrato, string> = { aceptado: 'text-verde-oscuro', pendiente: 'text-rojo-oscuro', desactualizado: 'text-ambar-oscuro', exento: 'text-texto-sutil' }

// Quién aceptó su contrato (clientes) o su acuerdo (compitas), en qué versión y cuándo. Solo lectura, sin teléfonos ni correos.
export default function Contratos({ d, ver, tipo, enlace, puedeEnviar }: { d: DatosContratos; ver: VerContratos; tipo: TipoContrato; enlace: Enlace; puedeEnviar: boolean }) {
  const lista = filtrarContratos(d.filas, ver, tipo)
  const n = contarContratos(d.filas, tipo)
  const vigente = tipo === 'cliente' ? d.vigentes.cliente : d.vigentes.compita
  return (
    <section className="max-w-3xl space-y-3">
      <div className="flex flex-wrap items-center gap-1.5">
        <InfoBoton que="Qué es esta pantalla" texto="Quién aceptó su contrato (clientes) o su acuerdo de vinculación (compitas), en qué versión y cuándo. Cada versión nueva obliga a aceptar de nuevo, y quien no la haya aceptado aparece en Pendientes. Un cliente anterior a los contratos aparece como «No le toca». La constancia completa (texto, fecha, IP) queda guardada y no se puede editar." />
        <Link prefetch={false} href={enlace({ co_tipo: null, co_ver: null })} aria-pressed={tipo === 'cliente'} className={clasesChip(tipo === 'cliente')}>Clientes</Link>
        <Link prefetch={false} href={enlace({ co_tipo: 'compita', co_ver: null })} aria-pressed={tipo === 'compita'} className={clasesChip(tipo === 'compita')}>Compitas</Link>
        <span className="mx-1 text-texto-sutil">|</span>
        <Link prefetch={false} href={enlace({ co_ver: null })} aria-pressed={ver === 'pendientes'} className={clasesChip(ver === 'pendientes')}>Pendientes <span className="ml-1 opacity-70">{n.pendientes}</span></Link>
        <Link prefetch={false} href={enlace({ co_ver: 'aceptados' })} aria-pressed={ver === 'aceptados'} className={clasesChip(ver === 'aceptados')}>Aceptados <span className="ml-1 opacity-70">{n.aceptados}</span></Link>
        <Link prefetch={false} href={enlace({ co_ver: 'exentos' })} aria-pressed={ver === 'exentos'} className={clasesChip(ver === 'exentos')}>No les toca <span className="ml-1 opacity-70">{n.exentos}</span></Link>
      </div>
      <p className="text-xs text-texto-sutil">Versión vigente: {vigente}</p>
      {lista.length === 0 ? <p className="rounded-xl border border-borde bg-blanco px-3 py-4 text-sm text-texto-medio">No hay nadie en esta lista.</p> : (
        <ul className={CLASE_LISTA}>
          {lista.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2.5">
              <div className="min-w-48 flex-1">
                <div className="text-sm font-bold">{f.nombre}</div>
                <div className={`text-xs ${CLASE[f.estado]}`}>
                  {ETIQUETA[f.estado]}{f.version ? ` · versión ${f.version}` : ''}{f.aceptadoEn ? ` · ${cuandoLinea(f.aceptadoEn)}` : ''}
                </div>
                {f.hash && <div className="text-xs text-texto-sutil">Huella del texto: {f.hash}</div>}
                {f.tipo === 'compita' && !f.aprobado && f.estado !== 'aceptado' && f.estado !== 'exento' && <div className="text-xs text-texto-sutil">Todavía no está aprobado: el enlace sale cuando lo apruebes.</div>}
              </div>
              {puedeEnviar && f.tipo === 'compita' && f.aprobado && (f.estado === 'pendiente' || f.estado === 'desactualizado') && <EnviarAcuerdo compitaId={f.id} />}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
