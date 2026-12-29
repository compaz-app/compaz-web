'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'

// La selfie que el compita se tomó al llegar, junto a la foto de su perfil, para que la familia compare a la persona y la casa.
// Si algo no cuadra, la familia lo dice con un toque; si todo está bien, el botón de la tarjeta («Confirmar y empezar») ya cubre ese caso.
type Rechazo = 'no_compita' | 'no_casa' | 'no_se_ve'
type Datos = { llego: boolean; llegada_en?: string; rechazo?: Rechazo | null; identidad_verificada?: boolean; compita_nombre?: string | null; compita_foto?: string | null }

const RESPUESTA: Record<Rechazo, string> = {
  no_compita: 'Avisamos al equipo de inmediato. Tu compita espera afuera y la visita no empieza hasta que el equipo te contacte.',
  no_casa: 'Le avisamos a tu compita que revise la dirección.',
  no_se_ve: 'Le pedimos otra foto a tu compita. Te avisamos cuando llegue.',
}

export default function VerificarLlegada({ nombre }: { nombre?: string | null }) {
  const router = useRouter()
  const [d, setD] = useState<Datos | null>(null)
  const [cargando, setCargando] = useState<Rechazo | null>(null)
  const [error, setError] = useState('')
  const [dudas, setDudas] = useState(false)
  const [grande, setGrande] = useState<string | null>(null)
  const cargar = () => fetch('/api/visita/llegada', { cache: 'no-store' }).then((r) => r.json()).then((j) => setD(j.ok ? j.data : null)).catch(() => setD(null))
  useEffect(() => { void cargar() }, [])

  async function responder(motivo: Rechazo) {
    setCargando(motivo); setError('')
    try {
      const r = await fetch('/api/visita/llegada', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accion: 'rechazar', motivo }) })
      const j = await r.json().catch(() => ({}))
      if (r.ok && j.ok !== false) { await cargar(); router.refresh() } else setError(j.error ?? 'No pudimos registrar tu respuesta. Intenta de nuevo.')
    } catch { setError('Sin conexión. Intenta de nuevo.') } finally { setCargando(null) }
  }

  const sello = encodeURIComponent(d?.llegada_en ?? '')
  const nom = d?.compita_nombre ?? nombre ?? 'tu compita'
  return (
    <div className="mt-4">
      <div className="grid grid-cols-2 gap-3">
        <figure>
          {d?.compita_foto
            // eslint-disable-next-line @next/next/no-img-element
            ? <button type="button" onClick={() => setGrande(d.compita_foto!)} aria-label={`Ampliar la foto de perfil de ${nom}`} className="block w-full"><img src={d.compita_foto} alt={`Foto de perfil de ${nom}`} className="aspect-[3/4] w-full rounded-2xl object-cover" /></button>
            : <div aria-hidden className="flex aspect-[3/4] w-full items-center justify-center rounded-2xl bg-morado-medio text-4xl font-extrabold text-blanco">{nom[0]?.toUpperCase()}</div>}
          <figcaption className="mt-1 text-center text-sm font-bold text-morado-sutil">Su perfil</figcaption>
        </figure>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <button type="button" onClick={() => setGrande(`/api/visita/llegada-foto?t=${sello}`)} aria-label="Ampliar la selfie de llegada" className="block w-full"><img src={`/api/visita/llegada-foto?t=${sello}`} alt="Selfie que se tomó tu compita al llegar, con la fachada detrás" className="aspect-[3/4] w-full rounded-2xl object-cover" /></button>
          <figcaption className="mt-1 text-center text-sm font-bold text-morado-sutil">Ahora, en tu puerta</figcaption>
        </figure>
      </div>
      <p className="mt-3 text-base font-bold text-morado-profundo">¿Es la misma persona y es tu casa? Toca una foto para verla grande.</p>
      {grande && (
        <button type="button" onClick={() => setGrande(null)} aria-label="Cerrar la foto" className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-morado-profundo p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={grande} alt="Foto ampliada" className="max-h-[85dvh] w-full object-contain" />
          <span className="text-base font-bold text-blanco">Toca para cerrar</span>
        </button>
      )}

      {d?.identidad_verificada && !d.rechazo ? (
        <p role="status" className="mt-3 text-base font-bold text-verde-oscuro">El equipo de Compaz verificó a tu compita. Ya puede continuar.</p>
      ) : d?.rechazo ? (
        <p role="status" className="mt-3 text-base font-bold text-rojo-oscuro">{RESPUESTA[d.rechazo]}</p>
      ) : !dudas ? (
        <div className="mt-3"><Boton variante="fantasma" info="Muestra las opciones para avisar si la persona, la casa o la foto no están bien." onClick={() => setDudas(true)}>Algo no cuadra</Boton></div>
      ) : (
        <div className="mt-3 grid gap-2">
          <Boton variante="peligro" info="Usa este botón si la persona de la selfie no es la de su perfil. Avisamos al equipo en el acto y tu compita espera afuera: no entra a tu casa." onClick={() => responder('no_compita')} cargando={cargando === 'no_compita'} disabled={!!cargando}>No es mi compita</Boton>
          <Boton variante="secundario" info="Usa este botón si la fachada de la foto no es la de tu casa. Le pedimos a tu compita que revise la dirección." onClick={() => responder('no_casa')} cargando={cargando === 'no_casa'} disabled={!!cargando}>No es mi casa</Boton>
          <Boton variante="fantasma" info="Usa este botón si la foto salió borrosa u oscura y no puedes comparar. Le pedimos a tu compita que se tome otra." onClick={() => responder('no_se_ve')} cargando={cargando === 'no_se_ve'} disabled={!!cargando}>No se ve bien</Boton>
        </div>
      )}
      {error && <p role="alert" className="mt-2 text-base font-bold text-rojo-oscuro">{error}</p>}
    </div>
  )
}
