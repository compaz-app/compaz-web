import Boton from '@/components/ui/base/Boton'

// Primera pantalla del registro del compita: qué tener a mano y cuánto tarda. Aprobada el 2026-12-10 (texto mínimo, sin decir que se guarda).
const A_MANO = [
  'Tu cédula',
  'Tu certificado de antecedentes penales (PDF o foto)',
  'Nombre y teléfono de 2 personas con quienes trabajaste hace poco',
  'Una foto tuya, de frente y con buena luz',
]

/** Hasta cuándo sirve el enlace, en la hora del teléfono de quien lo abre. */
export function AvisoPlazo({ vence }: { vence: string }) {
  const hasta = new Date(vence).toLocaleString('es-VE', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  return <p role="status" className="mt-4 rounded-2xl bg-amarillo-claro px-4 py-3 text-base font-bold leading-relaxed text-morado-profundo">Tienes hasta el {hasta} para completar tu inscripción. Después el enlace se vence.</p>
}

export default function PantallaInicio({ onEmpezar, vence = null }: { onEmpezar: () => void; vence?: string | null }) {
  return (
    <div className="mx-auto max-w-xl px-5 pb-16 pt-10">
      <h1 className="font-display text-3xl font-extrabold text-morado-profundo">Antes de empezar</h1>
      {vence && <AvisoPlazo vence={vence} />}
      <p className="mt-6 text-base font-semibold text-texto-oscuro">Ten a la mano:</p>
      <ol className="mt-3 space-y-3">
        {A_MANO.map((t, i) => (
          <li key={t} className="flex items-start gap-3 rounded-2xl border-2 border-borde bg-blanco px-4 py-3 text-base text-texto-oscuro">
            <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-morado-medio text-sm font-extrabold text-blanco">{i + 1}</span>
            <span className="min-w-0 pt-0.5">{t}</span>
          </li>
        ))}
      </ol>
      <p className="mt-6 rounded-2xl bg-fondo-lavanda px-4 py-3 text-sm leading-relaxed text-texto-medio">
        Las fotos de documentos deben verse nítidas y completas, y no pueden ser fotos de una pantalla. Si descargaste el certificado, sube el PDF.
      </p>
      <p className="mt-6 text-base font-semibold text-texto-oscuro">Resérvate unos 5 minutos.</p>
      <div className="mt-6">
        <Boton onClick={onEmpezar} info="Empieza el registro. Son 3 pantallas cortas: tus datos, lo que ofreces y la verificación.">Empezar</Boton>
      </div>
    </div>
  )
}
