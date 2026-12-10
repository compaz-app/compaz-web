import { colors } from '@/lib/design'

// Dibujos livianos de cómo SÍ y cómo NO se ve la foto de un documento. Evitan lo que más llega mal: borrosas, cortadas, con reflejo y fotos de otra pantalla.
// Son dibujos y no fotos: cargan al instante con datos lentos y no muestran ningún documento real.

type Tipo = 'cedula' | 'certificado'

function Documento({ tipo }: { tipo: Tipo }) {
  const f = { stroke: colors.bordeLavanda, strokeWidth: 1 }
  if (tipo === 'cedula') {
    return (
      <g>
        <rect x="12" y="14" width="96" height="58" rx="4" fill={colors.blanco} {...f} />
        <rect x="20" y="24" width="26" height="34" rx="2" fill={colors.lavandaSutil} />
        <rect x="54" y="26" width="46" height="5" rx="2" fill={colors.textoSutil} />
        <rect x="54" y="37" width="38" height="5" rx="2" fill={colors.gris400} />
        <rect x="54" y="48" width="44" height="5" rx="2" fill={colors.gris400} />
        <rect x="20" y="62" width="50" height="4" rx="2" fill={colors.gris400} />
      </g>
    )
  }
  return (
    <g>
      <rect x="32" y="6" width="56" height="72" rx="3" fill={colors.blanco} {...f} />
      <rect x="40" y="14" width="40" height="5" rx="2" fill={colors.textoSutil} />
      {[26, 34, 42, 50, 58, 66].map((y) => <rect key={y} x="40" y={y} width={y % 16 === 2 ? 30 : 40} height="3" rx="1.5" fill={colors.gris400} />)}
    </g>
  )
}

type Ejemplo = { clave: string; etiqueta: string; bien: boolean; dibujo: (tipo: Tipo) => React.ReactNode }
const EJEMPLOS: Ejemplo[] = [
  { clave: 'bien', etiqueta: 'Así sí', bien: true, dibujo: (t) => <Documento tipo={t} /> },
  { clave: 'borrosa', etiqueta: 'Borrosa', bien: false, dibujo: (t) => <g style={{ filter: 'blur(2.2px)' }}><Documento tipo={t} /></g> },
  { clave: 'cortada', etiqueta: 'Cortada', bien: false, dibujo: (t) => <g transform="translate(34 8)"><Documento tipo={t} /></g> },
  { clave: 'reflejo', etiqueta: 'Con reflejo', bien: false, dibujo: (t) => (<><Documento tipo={t} /><ellipse cx="78" cy="38" rx="30" ry="18" fill={colors.blanco} opacity="0.93" /></>) },
  {
    clave: 'pantalla', etiqueta: 'De pantalla', bien: false,
    dibujo: (t) => (
      <>
        <rect x="3" y="3" width="114" height="66" rx="4" fill={colors.textoMedio} />
        <g transform="translate(6 -1) scale(0.9)"><Documento tipo={t} /></g>
        <rect x="52" y="69" width="16" height="9" fill={colors.textoMedio} />
        <rect x="40" y="77" width="40" height="4" rx="2" fill={colors.textoMedio} />
      </>
    ),
  },
]

export default function EjemplosFotoDocumento({ tipo }: { tipo: Tipo }) {
  return (
    <ul className="mb-3 grid grid-cols-5 gap-1.5" aria-label="Ejemplos de cómo debe y no debe verse la foto">
      {EJEMPLOS.map((e) => (
        <li key={e.clave} className="text-center">
          <div className={`overflow-hidden rounded-lg bg-fondo-claro ${e.bien ? 'border-2 border-verde' : 'border border-rojo-claro'}`}>
            <svg viewBox="0 0 120 84" width="100%" role="img" aria-label={e.bien ? 'Documento completo y nítido' : `Documento: ${e.etiqueta.toLowerCase()}`}>{e.dibujo(tipo)}</svg>
          </div>
          <p className={`mt-1 text-[11px] font-bold leading-tight ${e.bien ? 'text-verde-oscuro' : 'text-rojo-oscuro'}`}>{e.bien ? '✓' : '✕'} {e.etiqueta}</p>
        </li>
      ))}
    </ul>
  )
}
