'use client'

import { useEffect, useRef, useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import Tarjeta from '@/components/ui/base/Tarjeta'
import Aviso from '@/components/ui/base/Aviso'
import type { TextoContrato } from '@/lib/contratos'

// Lectura y aceptación de un contrato electrónico (el del cliente y el acuerdo del compita usan esta misma pantalla).
// Se lee completo (hay que llegar al final) y se acepta con una casilla y un botón. Quien la usa pone de dónde sale el texto y qué hace al aceptar.
export type DatosContrato = { texto: TextoContrato; aceptado: boolean; requerido: boolean }
export type ResultadoCarga = { ok: true; datos: DatosContrato } | { ok: false; error: string }
export type ResultadoAceptar = { ok: true } | { ok: false; error: string }

/** **negrita** dentro de un párrafo, sin HTML suelto. */
function Parrafo({ t }: { t: string }) {
  const partes = t.split('**')
  return <p className="mb-3 leading-relaxed">{partes.map((p, i) => (i % 2 === 1 ? <strong key={i}>{p}</strong> : <span key={i}>{p}</span>))}</p>
}

export default function LecturaContrato(p: {
  cargar: () => Promise<ResultadoCarga>
  aceptar: (version: string) => Promise<ResultadoAceptar>
  /** Texto de la casilla. */
  casilla: string
  /** El ⓘ del botón de aceptar. */
  info: string
  /** Qué ver cuando ya lo aceptó o no le toca. */
  volver?: { href: string; texto: string }
  /** Qué hace al aceptar (por ejemplo, llevar al portal). Si no se da, se muestra el mensaje de listo. */
  alAceptar?: () => void
  mensajeListo?: string
  /** Si no le toca aceptar. */
  notaNoRequerido?: string
}) {
  const [datos, setDatos] = useState<DatosContrato | null>(null)
  const [error, setError] = useState('')
  const [leido, setLeido] = useState(false)
  const [acepto, setAcepto] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [listo, setListo] = useState(false)

  useEffect(() => {
    p.cargar().then((r) => { if (r.ok) setDatos(r.datos); else setError(r.error) })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // "Leído" = el final del texto ya apareció en pantalla. Se desplaza la página entera (sin caja con scroll propio, que en el teléfono escondía el botón).
  const fin = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = fin.current
    if (!datos || !el) return
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting || e.boundingClientRect.top < 0) setLeido(true) })
    obs.observe(el)
    return () => obs.disconnect()
  }, [datos])

  async function aceptar() {
    if (!datos || !acepto || guardando) return
    setGuardando(true); setError('')
    const r = await p.aceptar(datos.texto.version)
    if (!r.ok) { setError(r.error); setGuardando(false); return }
    if (p.alAceptar) { p.alAceptar(); return }
    setListo(true); setGuardando(false)
  }

  if (error && !datos) return <main className="mx-auto max-w-2xl px-4 py-8"><Aviso tono="peligro">{error}</Aviso></main>
  if (!datos) return <main className="mx-auto max-w-2xl px-4 py-8 text-morado-claro" aria-busy="true">Cargando...</main>

  const { texto, aceptado, requerido } = datos
  const yaListo = aceptado || listo
  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:py-10">
      <h1 className="mb-2 font-extrabold text-morado-profundo text-[length:clamp(1.4rem,5vw,1.9rem)]">{texto.titulo}</h1>
      <p className="mb-4 text-sm text-morado-claro">Versión {texto.version}</p>

      {texto.provisional && <div className="mb-4"><Aviso tono="advertencia" tamano="compacto">Texto provisional, pendiente de revisión legal.</Aviso></div>}
      {listo && <div className="mb-4"><Aviso tono="exito" tamano="compacto">{p.mensajeListo ?? 'Listo, quedó guardada tu aceptación.'}</Aviso></div>}
      {aceptado && !listo && <div className="mb-4"><Aviso tono="exito" tamano="compacto">Ya aceptaste esta versión. Puedes releerla cuando quieras.</Aviso></div>}
      {!aceptado && !requerido && <div className="mb-4"><Aviso tono="info" tamano="compacto">{p.notaNoRequerido ?? 'No necesitas aceptarlo. Puedes leerlo aquí.'}</Aviso></div>}

      <Tarjeta className="mb-4">
        <div className="text-[0.95rem] text-morado-profundo">
          {texto.intro.map((t, i) => <Parrafo key={`i${i}`} t={t} />)}
          {texto.secciones.map((s, i) => (
            <section key={i} className="mb-5">
              {s.titulo && <h2 className="mb-2 mt-4 text-base font-extrabold">{s.titulo}</h2>}
              {s.parrafos.map((t, j) => <Parrafo key={j} t={t} />)}
            </section>
          ))}
        </div>
        <div ref={fin} aria-hidden="true" className="h-px" />
      </Tarjeta>

      {requerido && !yaListo && (
        <div className="sticky bottom-0 -mx-4 grid gap-3 border-t border-borde bg-blanco px-4 py-3 shadow-lg">
          {!leido ? (
            <>
              <p className="text-sm text-morado-claro">Para aceptarlo, llega hasta el final del texto.</p>
              <Boton variante="secundario" info="Te lleva al final del acuerdo, donde puedes marcar la casilla y aceptar. No acepta nada por sí solo." onClick={() => fin.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Ir al final para aceptar</Boton>
            </>
          ) : (
            <>
              <label className="flex items-start gap-3 rounded-2xl border border-borde bg-blanco p-3">
                <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-naranja" />
                <span className="text-sm font-semibold text-morado-profundo">{p.casilla}</span>
              </label>
              {error && <Aviso tono="peligro" tamano="compacto">{error}</Aviso>}
              <Boton onClick={aceptar} disabled={!acepto || guardando} cargando={guardando} info={p.info}>Aceptar</Boton>
            </>
          )}
        </div>
      )}
      {p.volver && (yaListo || !requerido) && <Boton href={p.volver.href} variante="secundario" navegacion>{p.volver.texto}</Boton>}
    </main>
  )
}
