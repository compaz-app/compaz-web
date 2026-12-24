'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'
import InfoBoton from '@/components/ui/InfoBoton'
import { MAX_TEXTO_AYUDA, TEMAS_AYUDA, rutaAyuda, type MensajeAyuda, type TemaAyuda } from '@/lib/ayuda-portal-tipos'

const cuando = (iso: string) => new Date(iso).toLocaleString('es-VE', { timeZone: 'America/Caracas', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

// La pantalla «Ayuda» del portal: elegir un tema, escribirle al equipo y leer sus respuestas. El tema elegido va en la dirección (?ayuda=1&tema=visita).
export default function AyudaPortal({ mensajes, tema, preview = null }: { mensajes: MensajeAyuda[]; tema: TemaAyuda | null; /** Id del cliente si es la vista previa del equipo: se ve, pero no se envía. */ preview?: string | null }) {
  const router = useRouter()
  const [texto, setTexto] = useState('')
  const [cargando, setCargando] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [fallo, setFallo] = useState<{ texto: string; porQue?: string } | null>(null)
  const yaAbierto = !!tema && mensajes.some((m) => m.tema === tema && m.abierto)

  async function enviar() {
    setCargando(true); setFallo(null)
    try {
      const r = await fetch('/api/portal/ayuda', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tema, texto }) })
      const d = await r.json().catch(() => ({}))
      if (r.ok && d.ok) { setTexto(''); setEnviado(true); router.replace(rutaAyuda()); router.refresh() }
      else setFallo({ texto: d.error ?? 'No pudimos enviarlo. Intenta de nuevo.', porQue: d.porQue })
    } catch { setFallo({ texto: 'Sin conexión. Intenta de nuevo.' }) } finally { setCargando(false) }
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-borde bg-blanco p-4">
        {tema ? (
          <>
            <Link href={rutaAyuda({ preview })} className="inline-flex min-h-11 items-center text-base font-bold text-morado-medio">← Elegir otro tema</Link>
            <p className="text-base text-morado-claro">{TEMAS_AYUDA[tema]}</p>
            <h1 className="mt-1 text-xl font-extrabold text-morado-profundo"><label htmlFor="texto-ayuda">Cuéntanos qué pasó</label></h1>
            {yaAbierto && <p className="mt-2 rounded-xl bg-fondo-lavanda p-3 text-base text-morado-profundo">Ya tenemos tu mensaje sobre este tema y lo estamos revisando. Puedes agregar más detalles.</p>}
            <textarea id="texto-ayuda" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={MAX_TEXTO_AYUDA} disabled={cargando} className="mt-3 min-h-36 w-full rounded-xl border border-borde bg-blanco p-3 text-base text-morado-profundo" />
            <div className="mt-3"><Boton info={preview ? 'En la vista previa no se envía nada.' : 'Envía tu mensaje al equipo de Compaz. Tu compita no lo ve.'} disabled={!texto.trim() || !!preview} cargando={cargando} onClick={enviar}>Enviar al equipo</Boton></div>
            {fallo && <p role="alert" className="mt-2 flex flex-wrap items-center gap-1 text-base font-bold text-rojo-oscuro"><span>{fallo.texto}</span>{fallo.porQue && <InfoBoton que="Por qué" texto={fallo.porQue} />}</p>}
          </>
        ) : (
          <>
            {enviado && <p role="status" className="mb-4 rounded-xl bg-fondo-lavanda p-3 text-base text-morado-profundo"><strong>Recibimos tu mensaje.</strong> Te respondemos aquí y te avisamos por correo.</p>}
            <h1 className="text-xl font-extrabold text-morado-profundo">¿En qué te ayudamos?</h1>
            <ul className="mt-2 divide-y divide-borde">
              {(Object.keys(TEMAS_AYUDA) as TemaAyuda[]).map((t) => (
                <li key={t}><Link href={rutaAyuda({ tema: t, preview })} onClick={() => setEnviado(false)} className="flex min-h-14 items-center justify-between gap-3 text-base font-bold text-morado-medio hover:bg-fondo-claro">{TEMAS_AYUDA[t]}<span aria-hidden className="text-morado-sutil">▸</span></Link></li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-4 text-sm text-morado-claro">Si es una emergencia médica, llama primero a los servicios de emergencia.</p>
      </section>
      {mensajes.length > 0 && (
        <section className="rounded-2xl border border-borde bg-blanco p-4">
          <h2 className="text-lg font-extrabold text-morado-profundo">Tus mensajes</h2>
          <ul className="mt-3 space-y-3">
            {mensajes.map((m) => (
              <li key={m.id} className={`rounded-xl p-3 ${m.autor === 'equipo' ? 'bg-fondo-lavanda' : 'border border-borde'}`}>
                <p className="text-sm font-bold text-morado-claro">{m.autor === 'equipo' ? 'Equipo de Compaz' : 'Tú'} · {TEMAS_AYUDA[m.tema]}</p>
                <p className="mt-1 whitespace-pre-wrap break-words text-base text-morado-profundo">{m.texto}</p>
                <p className="mt-1 text-xs text-morado-sutil">{cuando(m.creado_en)}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
