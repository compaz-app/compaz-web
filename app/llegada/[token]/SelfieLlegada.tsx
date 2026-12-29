'use client'

import { useEffect, useRef, useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import InfoBoton from '@/components/ui/InfoBoton'

// Selfie de llegada: cámara frontal EN VIVO (no hay botón para elegir una foto de la galería, a propósito: es lo que prueba que estás ahí ahora).
type Fase = 'inicio' | 'camara' | 'revisar' | 'enviando' | 'listo'

export default function SelfieLlegada({ token, cliente }: { token: string; cliente: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const flujo = useRef<MediaStream | null>(null)
  const [fase, setFase] = useState<Fase>('inicio')
  const [foto, setFoto] = useState<{ blob: Blob; url: string } | null>(null)
  const [error, setError] = useState('')
  const [listaCamara, setListaCamara] = useState(false) // ya hay imagen: antes de eso no se puede tomar la foto

  const apagar = () => { flujo.current?.getTracks().forEach((t) => t.stop()); flujo.current = null }
  useEffect(() => () => apagar(), [])
  useEffect(() => () => { if (foto) URL.revokeObjectURL(foto.url) }, [foto])

  // La imagen se conecta cuando el <video> YA está en pantalla. Antes se intentaba en el siguiente fotograma y en iPhone todavía no existía: quedaba negro.
  useEffect(() => {
    const v = video.current
    if (fase !== 'camara' || !v || !flujo.current) return
    v.srcObject = flujo.current
    v.play().catch(() => setError('La cámara no arrancó. Toca la pantalla negra para iniciarla.'))
  }, [fase])

  async function abrirCamara() {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) { setError('Este navegador no deja usar la cámara. Abre el enlace en Chrome o Safari desde tu teléfono.'); return }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      flujo.current = s; setListaCamara(false); setFase('camara')
    } catch { setError('No pudimos abrir la cámara. Permite el acceso a la cámara en tu navegador y toca el botón de nuevo.') }
  }

  function tomar() {
    const v = video.current; if (!v || !v.videoWidth) return
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight
    c.getContext('2d')?.drawImage(v, 0, 0)
    c.toBlob((b) => {
      if (!b) { setError('No pudimos tomar la foto. Intenta de nuevo.'); return }
      apagar(); setFoto({ blob: b, url: URL.createObjectURL(b) }); setFase('revisar')
    }, 'image/jpeg', 0.88)
  }

  async function enviar() {
    if (!foto) return
    setFase('enviando'); setError('')
    const fd = new FormData(); fd.append('token', token); fd.append('foto', foto.blob, 'selfie.jpg')
    try {
      const r = await fetch('/api/visita/llegada-selfie', { method: 'POST', body: fd })
      const d = await r.json().catch(() => ({}))
      if (r.ok && d.ok !== false) setFase('listo')
      else { setError(d.error ?? 'No pudimos enviar la foto. Intenta de nuevo.'); setFase('revisar') }
    } catch { setError('Sin conexión. Intenta de nuevo.'); setFase('revisar') }
  }

  if (fase === 'listo') return (
    <div role="status" className="rounded-2xl border-2 border-verde-oscuro bg-blanco p-5">
      <h1 className="text-xl font-extrabold text-morado-profundo">Listo, avisamos a tu cliente</h1>
      <p className="mt-2 text-morado-claro">Vuelve a Telegram para seguir: ahí te espera el siguiente paso.</p>
    </div>
  )

  // Con la cámara o la foto en pantalla todo cabe sin desplazar: la imagen ocupa lo que sobre y el botón queda siempre a la vista.
  const conImagen = fase !== 'inicio'
  return (
    <div className={conImagen ? 'flex h-[calc(100dvh-3rem)] flex-col gap-3' : 'grid gap-4'}>
      <header className="shrink-0">
        <h1 className="text-[length:clamp(1.25rem,5.6vw,1.5rem)] font-extrabold leading-tight text-morado-profundo">Tu selfie de llegada</h1>
        {conImagen ? <p className="mt-1 text-morado-claro">{fase === 'camara' ? 'Que se vean tu cara y la puerta.' : '¿Se ven tu cara y la puerta?'}</p> : <>
        <p className="mt-2 text-morado-claro">Sácate la foto con la fachada detrás{cliente ? ` de la casa de ${cliente}` : ''}. Que se vean tu cara y la puerta o la entrada del edificio.</p>
        <p className="mt-1 flex items-center gap-1 text-sm text-morado-sutil">Solo se puede con la cámara, no con una foto guardada.<InfoBoton que="Por qué solo con la cámara" texto="Tu cliente compara esta foto con tu perfil y con su casa. Tiene que ser una foto de este momento para que sirva de verdad. La ve solo la familia y se borra a los 90 días." /></p>
      </>}
      </header>

      {fase === 'camara' && (
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-morado-profundo">
          {/* El espejo es solo de la vista previa, como en cualquier cámara frontal: la foto sale sin voltear. */}
          <video ref={video} autoPlay playsInline muted onPlaying={() => { setListaCamara(true); setError('') }} onClick={() => void video.current?.play()} className="h-full w-full object-cover [transform:scaleX(-1)]" />
        </div>
      )}
      {foto && (fase === 'revisar' || fase === 'enviando') && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto.url} alt="Tu selfie con la fachada detrás" className="min-h-0 w-full flex-1 rounded-2xl bg-morado-profundo object-contain" />
      )}

      {error && <p role="alert" className="font-bold text-rojo-oscuro">{error}</p>}

      {fase === 'inicio' && <Boton info="Abre la cámara frontal de tu teléfono para tomar la selfie. No se manda nada hasta que tú confirmes la foto." onClick={abrirCamara}>Abrir la cámara</Boton>}
      {fase === 'camara' && <Boton info="Toma la foto en este momento. Antes de enviarla podrás verla y repetirla." onClick={tomar} disabled={!listaCamara}>Tomar la foto</Boton>}
      {(fase === 'revisar' || fase === 'enviando') && (
        <div className="grid gap-3">
          <Boton info="Envía esta foto a tu cliente para avisarle que llegaste. Se ve tu cara y la fachada." onClick={enviar} cargando={fase === 'enviando'}>Enviar esta foto</Boton>
          <Boton variante="secundario" info="Descarta esta foto y vuelve a abrir la cámara para tomar otra." onClick={() => { setFoto(null); void abrirCamara() }} disabled={fase === 'enviando'}>Repetir la foto</Boton>
        </div>
      )}
    </div>
  )
}
