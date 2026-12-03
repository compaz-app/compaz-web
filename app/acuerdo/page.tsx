'use client'

import { Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import LecturaContrato, { type DatosContrato } from '@/components/contrato/LecturaContrato'

// El acuerdo de vinculación del compita. Se entra con un enlace firmado que le llega por Telegram (o por correo) cuando el equipo lo aprueba.
function Acuerdo() {
  const token = useSearchParams().get('t') ?? ''
  return (
    <LecturaContrato
      cargar={async () => {
        try {
          const r = await fetch(`/api/acuerdo?t=${encodeURIComponent(token)}`)
          const j = await r.json().catch(() => null)
          if (!r.ok || !j?.data) return { ok: false, error: j?.error ?? 'No pudimos cargar el acuerdo. Recarga la página.' }
          return { ok: true, datos: j.data as DatosContrato }
        } catch { return { ok: false, error: 'No pudimos cargar el acuerdo. Revisa tu conexión y recarga la página.' } }
      }}
      aceptar={async (version) => {
        const r = await fetch('/api/acuerdo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token, version }) })
        const j = await r.json().catch(() => null)
        return r.ok ? { ok: true } : { ok: false, error: j?.error ?? 'No pudimos guardar tu aceptación. Inténtalo de nuevo.' }
      }}
      casilla="He leído y acepto los términos del acuerdo de vinculación como Compita de Compaz."
      info="Guarda tu aceptación con la fecha y la hora. Desde ese momento apareces ante las familias y puedes recibir solicitudes. Solo se activa cuando marcas la casilla."
      mensajeListo="Listo. Tu aceptación quedó guardada. Ya puedes recibir solicitudes por Telegram."
    />
  )
}

export default function AcuerdoPage() {
  return <Suspense fallback={<main className="mx-auto max-w-2xl px-4 py-8 text-morado-claro">Cargando...</main>}><Acuerdo /></Suspense>
}
