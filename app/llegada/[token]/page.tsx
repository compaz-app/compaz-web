import type { Metadata } from 'next'
import { validarEnlaceSelfie } from '@/lib/llegada-selfie'
import SelfieLlegada from './SelfieLlegada'

// Página del compita para la selfie de llegada. No se indexa. Se entra solo con el enlace de un solo uso que manda el bot por Telegram.
export const metadata: Metadata = { title: 'Tu selfie de llegada', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function LlegadaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const datos = await validarEnlaceSelfie(token)
  return (
    <main className="mx-auto min-h-screen max-w-md bg-fondo-claro px-4 py-6">
      {datos ? <SelfieLlegada token={token} cliente={datos.clienteNombre} /> : (
        <div role="alert" className="rounded-2xl border-2 border-rojo-oscuro bg-blanco p-5">
          <h1 className="text-xl font-extrabold text-morado-profundo">Este enlace ya no sirve</h1>
          <p className="mt-2 text-morado-claro">Ya se usó o venció (dura 20 minutos). Vuelve a Telegram y toca «Iniciar visita» para recibir uno nuevo.</p>
        </div>
      )}
    </main>
  )
}
