'use client'

import { useRef, useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import InfoBoton from '@/components/ui/InfoBoton'
import { reducirFoto } from '@/lib/reducir-foto'

// Sube un documento (cédula o certificado) al instante, con vista previa y revisión de calidad en el servidor.
// El archivo va a un bucket privado; el formulario solo guarda la ruta que devuelve el servidor.

/** Miniatura como data URL: la política de seguridad de la página no permite imágenes blob:. */
async function miniatura(f: File): Promise<string | null> {
  try {
    const chica = await reducirFoto(f, { maxLado: 500, calidad: 0.7 })
    return await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => res(null); r.readAsDataURL(chica) })
  } catch { return null }
}

export type DocumentoSubido = { ruta: string; nombre: string }

export default function SubidaDocumento({ tipo, token, aceptaPdf, textoBoton, valor, onChange, simulado, endpoint = '/api/onboarding/upload-documento' }: {
  /** Ruta que recibe el archivo. Por defecto la de la planilla; el reenvío de un documento usa la suya. */
  endpoint?: string
  /** Vista previa del formulario (sin invitación): no se sube nada, solo se muestra cómo queda. */
  simulado?: boolean
  tipo: 'cedula' | 'antecedentes'
  token: string
  aceptaPdf: boolean
  textoBoton: string
  valor: DocumentoSubido | null
  onChange: (v: DocumentoSubido | null) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [error, setError] = useState<{ texto: string; porQue?: string } | null>(null)
  const [vista, setVista] = useState<string | null>(null)

  async function elegir(f: File) {
    setSubiendo(true); setError(null)
    try {
      const esImagen = f.type.startsWith('image/')
      if (simulado) { setVista(esImagen ? await miniatura(f) : null); onChange({ ruta: 'vista-previa', nombre: f.name }); return }
      const fd = new FormData()
      // Un documento necesita más resolución que una foto de perfil: si no, los números pequeños no se leen.
      fd.append('archivo', esImagen ? await reducirFoto(f, { maxLado: 2400, calidad: 0.9 }) : f)
      fd.append('tipo', tipo)
      fd.append('token', token)
      const r = await fetch(endpoint, { method: 'POST', body: fd })
      const j = await r.json().catch(() => null) as { data?: { ruta?: string }; error?: string; porQue?: string } | null
      if (!r.ok || !j?.data?.ruta) { setError({ texto: j?.error ?? 'No se pudo subir el archivo. Intenta de nuevo.', porQue: j?.porQue }); return }
      setVista(esImagen ? await miniatura(f) : null)
      onChange({ ruta: j.data.ruta, nombre: f.name })
    } catch {
      setError({ texto: 'No se pudo subir el archivo. Revisa tu conexión e intenta de nuevo.' })
    } finally {
      setSubiendo(false)
      if (ref.current) ref.current.value = ''
    }
  }

  return (
    <div>
      {valor ? (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-verde bg-verde-claro p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {vista ? <img src={vista} alt="Vista previa del documento" className="h-20 w-28 shrink-0 rounded-lg border border-borde bg-blanco object-contain" /> : null}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-verde-oscuro">✓ Archivo subido</p>
            <p className="truncate text-xs text-texto-medio">{valor.nombre}</p>
            {vista && <p className="mt-1 text-sm font-semibold text-texto-oscuro">¿Se lee bien?</p>}
          </div>
          <Boton tamano="compacto" variante="secundario" cargando={subiendo} onClick={() => ref.current?.click()} info="Elige otro archivo y reemplaza el que subiste. Úsalo si la foto no se lee bien.">Cambiar</Boton>
        </div>
      ) : (
        <Boton variante="secundario" cargando={subiendo} onClick={() => ref.current?.click()} info="Elige el archivo en tu teléfono o computador. Se sube de inmediato y solo lo ve el equipo de Compaz.">{textoBoton}</Boton>
      )}
      <input ref={ref} type="file" accept={aceptaPdf ? 'image/*,application/pdf' : 'image/*'} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void elegir(f) }} />
      {error && (
        <p role="alert" className="mt-2 flex items-start gap-1 text-sm font-semibold text-rojo-oscuro">
          <span>{error.texto}</span>
          {error.porQue && <InfoBoton que="Por qué" texto={error.porQue} />}
        </p>
      )}
    </div>
  )
}
