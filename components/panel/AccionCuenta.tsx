'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'
import DialogoPanel from '@/components/panel/DialogoPanel'
import InfoBoton from '@/components/ui/InfoBoton'

/**
 * Un botón de cuenta (bloquear, verificar, activar...) que pide confirmar antes de actuar. Llama a una ruta de /api/admin, que vuelve a comprobar
 * el permiso en el servidor: esconder el botón no protege nada. Al terminar refresca la ficha.
 */
export default function AccionCuenta({ texto, info, titulo, mensaje, url, metodo = 'POST', cuerpo, peligro = false, escribir, opcion, motivo, tamano = 'compacto', interruptor }: {
  /** Si se da, en lugar de botón se dibuja un interruptor con esta etiqueta y estado; al tocarlo abre la misma confirmación. */ interruptor?: { etiqueta: string; activo: boolean }
  tamano?: 'compacto' | 'chico'
  texto: string; info: string; titulo: string; mensaje: string; url: string; metodo?: 'POST' | 'PATCH' | 'DELETE'; cuerpo: Record<string, unknown>; peligro?: boolean
  /** Palabra que hay que escribir para poder confirmar (acciones que no se pueden deshacer). */ escribir?: string
  /** Cuadro de texto obligatorio (el motivo de la acción) que se suma al cuerpo como `motivo`. */ motivo?: { etiqueta: string; minimo: number }
  /** Casilla que se suma al cuerpo de la petición (por ejemplo, si la persona pidió borrar sus datos). */ opcion?: { clave: string; texto: string }
}) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [escrito, setEscrito] = useState('')
  const [marcada, setMarcada] = useState(false)
  const [textoMotivo, setTextoMotivo] = useState('')

  async function hacer() {
    setCargando(true); setError('')
    try {
      const r = await fetch(url, { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...cuerpo, ...(opcion ? { [opcion.clave]: marcada } : {}), ...(motivo ? { motivo: textoMotivo.trim() } : {}) }) })
      const j = await r.json().catch(() => null) as { ok?: boolean; error?: string } | null
      if (!r.ok || j?.ok === false) { setError(j?.error ?? `Error ${r.status}`); return }
      setAbierto(false); router.refresh()
    } catch { setError('Sin conexión. No se cambió nada: inténtalo otra vez.') } finally { setCargando(false) }
  }

  return (
    <>
      {interruptor ? (
        <div className="flex items-center justify-between gap-3 px-3 py-2">
          <span className="flex items-center gap-1 text-sm font-bold">{interruptor.etiqueta}<InfoBoton que={interruptor.etiqueta} texto={info} /></span>
          <button type="button" role="switch" aria-checked={interruptor.activo} aria-label={interruptor.etiqueta} onClick={() => setAbierto(true)} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${interruptor.activo ? 'bg-morado-medio' : 'bg-borde'}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-blanco transition-all ${interruptor.activo ? 'left-[22px]' : 'left-0.5'}`} />
          </button>
        </div>
      ) : (
        <Boton tamano={tamano} variante={peligro ? 'peligro' : 'secundario'} info={info} onClick={() => setAbierto(true)}>{texto}</Boton>
      )}
      {abierto && (
        <DialogoPanel titulo={titulo} onCerrar={() => setAbierto(false)}>
          <p className="mt-2 text-sm text-texto-medio">{mensaje}</p>
          {opcion && (
            <label className="mt-3 flex items-start gap-2 rounded-lg border border-borde bg-fondo-claro p-2 text-xs text-texto-medio">
              <input type="checkbox" checked={marcada} onChange={(e) => setMarcada(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{opcion.texto}</span>
            </label>
          )}
          {motivo && (
            <label className="mt-3 block text-xs text-texto-medio">{motivo.etiqueta}
              <textarea value={textoMotivo} onChange={(e) => setTextoMotivo(e.target.value)} rows={3} maxLength={500} className="mt-1 w-full rounded-lg border border-borde bg-blanco p-2 text-sm" />
            </label>
          )}
          {escribir && (
            <label className="mt-3 block text-xs text-texto-medio">Para confirmar, escribe <b>{escribir}</b>
              <input value={escrito} onChange={(e) => setEscrito(e.target.value)} autoComplete="off" className="mt-1 min-h-9 w-full rounded-lg border border-borde bg-blanco px-2 text-sm" />
            </label>
          )}
          {error && <p role="alert" className="mt-2 text-sm font-bold text-rojo-oscuro">{error}</p>}
          <div className="mt-4 flex justify-end gap-2">
            <Boton tamano="compacto" variante="fantasma" info="Cierra esta ventana sin cambiar nada." onClick={() => setAbierto(false)}>Cancelar</Boton>
            <Boton tamano="compacto" variante={peligro ? 'peligro' : 'primario'} cargando={cargando} disabled={(!!escribir && escrito.trim().toUpperCase() !== escribir.toUpperCase()) || (!!motivo && textoMotivo.trim().length < motivo.minimo)} info="Aplica el cambio ahora y queda anotado quién lo hizo." onClick={hacer}>{texto}</Boton>
          </div>
        </DialogoPanel>
      )}
    </>
  )
}
