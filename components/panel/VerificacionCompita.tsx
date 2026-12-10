'use client'

import { useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import { TituloBloque } from '@/components/panel/ui'

type Datos = {
  cedula: string; cedula_foto_url: string | null; antecedentes_url: string | null
  redes: { instagram?: string; facebook?: string; x?: string }
  referencias: { nombre: string; telefono: string; cargo: string }[]
  declaracion_version: string; declaracion_aceptada_en: string
}

// Verificación de identidad del compita (solo administrador). Se pide al tocar el botón: los enlaces a los documentos caducan a los 5 minutos y nunca se guardan.
export default function VerificacionCompita({ compitaId }: { compitaId: string }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [vacio, setVacio] = useState<string | null>(null)
  const [cargando, setCargando] = useState(false)

  async function ver() {
    setCargando(true); setVacio(null)
    try {
      const r = await fetch(`/api/admin/verificacion-compita?id=${encodeURIComponent(compitaId)}`)
      const j = await r.json().catch(() => null) as { data?: Datos; error?: string } | null
      if (r.ok && j?.data) setDatos(j.data); else setVacio(j?.error ?? 'No se pudo abrir la verificación.')
    } finally { setCargando(false) }
  }

  return (
    <section className="space-y-2">
      <TituloBloque>Verificación de identidad</TituloBloque>
      {!datos && <Boton tamano="compacto" variante="secundario" cargando={cargando} onClick={ver} info="Muestra su cédula, la foto de la cédula, los antecedentes penales, sus redes y sus 2 referencias. Los archivos se abren con un enlace que caduca a los 5 minutos. Solo para administradores.">Ver verificación</Boton>}
      {vacio && <p className="text-sm text-texto-sutil">{vacio}</p>}
      {datos && (
        <div className="space-y-2 text-sm">
          <p>Cédula <b>{datos.cedula}</b></p>
          <p className="flex flex-wrap gap-3">
            {datos.cedula_foto_url && <a className="font-bold text-morado-profundo underline" href={datos.cedula_foto_url} target="_blank" rel="noopener noreferrer">Foto de la cédula</a>}
            {datos.antecedentes_url && <a className="font-bold text-morado-profundo underline" href={datos.antecedentes_url} target="_blank" rel="noopener noreferrer">Antecedentes penales</a>}
          </p>
          <p className="flex flex-wrap gap-3">
            {Object.values(datos.redes).some(Boolean)
              ? Object.entries(datos.redes).map(([k, v]) => v ? <a key={k} className="font-bold text-morado-profundo underline" href={v} target="_blank" rel="noopener noreferrer">{k === 'x' ? 'X' : k === 'instagram' ? 'Instagram' : 'Facebook'}</a> : null)
              : <span className="text-texto-sutil">Sin redes</span>}
          </p>
          <ul className="space-y-1">
            {datos.referencias.map((r, i) => <li key={i}>Referencia {i + 1}: <b>{r.nombre}</b>, {r.cargo}, {r.telefono}</li>)}
          </ul>
          <p className="text-texto-sutil">Declaración aceptada el {new Date(datos.declaracion_aceptada_en).toLocaleDateString('es-VE')} ({datos.declaracion_version}).</p>
        </div>
      )}
    </section>
  )
}
