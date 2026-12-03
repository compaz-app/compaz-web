'use client'

import { useRouter } from 'next/navigation'
import LecturaContrato, { type DatosContrato } from '@/components/contrato/LecturaContrato'

// El contrato de servicio del cliente. Se llega aquí desde el portal cuando toca (después de pagar y de la ficha),
// o desde el enlace de la pantalla de pago, para leerlo antes. El servidor guarda la constancia (lib/contratos.ts).
export default function ContratoPage() {
  const router = useRouter()
  return (
    <LecturaContrato
      cargar={async () => {
        try {
          const r = await fetch('/api/contrato')
          if (r.status === 401) { window.location.href = `/login?returnTo=${encodeURIComponent('/contrato')}`; return { ok: false, error: '' } }
          const j = await r.json().catch(() => null)
          if (!r.ok || !j?.data) return { ok: false, error: j?.error ?? 'No pudimos cargar el contrato. Recarga la página.' }
          return { ok: true, datos: j.data as DatosContrato }
        } catch { return { ok: false, error: 'No pudimos cargar el contrato. Revisa tu conexión y recarga la página.' } }
      }}
      aceptar={async (version) => {
        const r = await fetch('/api/contrato', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version }) })
        const j = await r.json().catch(() => null)
        return r.ok ? { ok: true } : { ok: false, error: j?.error ?? 'No pudimos guardar tu aceptación. Inténtalo de nuevo.' }
      }}
      casilla="He leído y acepto los términos del contrato de prestación de servicios de Compaz."
      info="Guarda tu aceptación con la fecha y la hora, y te lleva a elegir el día de la primera visita. Solo se activa cuando marcas la casilla."
      alAceptar={() => router.push('/dashboard?sec=visitas')}
      volver={{ href: '/dashboard', texto: 'Volver a mi portal' }}
      notaNoRequerido="Tu cuenta es anterior a los contratos y no necesita aceptarlo. Puedes leerlo aquí."
    />
  )
}
