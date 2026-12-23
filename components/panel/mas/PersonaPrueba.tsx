'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'
import InfoBoton from '@/components/ui/InfoBoton'
import { TituloSeccion } from '@/components/panel/ui'
import { ZONAS_MUNICIPIOS } from '@/lib/venezuela'

const CAMPO = 'mt-1 min-h-9 w-full rounded-lg border border-borde bg-blanco px-2 text-sm'

export default function PersonaPrueba() {
  const router = useRouter()
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [estado, setEstado] = useState('Miranda')
  const [municipio, setMunicipio] = useState('Chacao')
  const [creando, setCreando] = useState<'cliente' | 'compita' | null>(null)
  const [hecho, setHecho] = useState<{ nombre: string; enlace: string } | null>(null)
  const [fallo, setFallo] = useState('')
  const [copiado, setCopiado] = useState(false)
  const listo = nombre.trim().length >= 2 && !!municipio && !creando

  async function crear(tipo: 'cliente' | 'compita') {
    setCreando(tipo); setFallo(''); setHecho(null); setCopiado(false)
    try {
      const r = await fetch('/api/admin/persona-prueba', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo, nombre: nombre.trim(), zona: `${estado} — ${municipio}`, correo: correo.trim() }) })
      const j = await r.json().catch(() => null) as { data?: { nombre: string; enlace: string }; error?: string } | null
      if (!r.ok || !j?.data) { setFallo(j?.error ?? `Error ${r.status}`); return }
      setHecho(j.data); setNombre(''); setCorreo(''); router.refresh()
    } catch { setFallo('Sin conexión: revisa en Personas antes de intentarlo otra vez.') } finally { setCreando(null) }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1"><TituloSeccion>Crear una persona de prueba</TituloSeccion><InfoBoton que="Qué es esto" texto="Crea un compita o un cliente ya aprobado, para probar. Van a la base real: el compita lo ven las familias en el mapa. Llevan «(prueba)» en el nombre. Quítalos desde su ficha en Personas cuando termines." /></div>
      <div className="space-y-2 rounded-xl border border-borde bg-blanco p-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="text-xs text-texto-medio">Nombre<input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={80} className={CAMPO} /></label>
          <label className="text-xs text-texto-medio">Correo (opcional, solo cliente)<input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} className={CAMPO} /></label>
          <label className="text-xs text-texto-medio">Estado
            <select value={estado} onChange={(e) => { setEstado(e.target.value); setMunicipio('') }} className={CAMPO}>{Object.keys(ZONAS_MUNICIPIOS).map((e) => <option key={e}>{e}</option>)}</select>
          </label>
          <label className="text-xs text-texto-medio">Municipio
            <select value={municipio} onChange={(e) => setMunicipio(e.target.value)} className={CAMPO}>
              <option value="">Elige un municipio</option>
              {(ZONAS_MUNICIPIOS[estado] ?? []).map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Boton tamano="compacto" cargando={creando === 'compita'} disabled={!listo} onClick={() => crear('compita')} info="Crea un compita activo y verificado, que sale en el mapa. No tiene Telegram: no le llegan avisos. Te da el enlace a su perfil.">Crear compita de prueba</Boton>
          <Boton tamano="compacto" variante="secundario" cargando={creando === 'cliente'} disabled={!listo} onClick={() => crear('cliente')} info="Crea un cliente activo, con la ficha lista y un plan de cortesía de 0 dólares. No envía correo: te da el enlace para entrar.">Crear cliente de prueba</Boton>
        </div>
        {hecho && (
          <div className="space-y-1">
            <p role="status" className="text-sm font-bold text-verde-oscuro">{hecho.nombre} creado. Su enlace de entrada:</p>
            <div className="flex flex-wrap items-center gap-2">
              <input readOnly value={hecho.enlace} aria-label="Enlace de entrada" onFocus={(e) => e.currentTarget.select()} className="min-h-9 min-w-56 flex-1 rounded-lg border border-borde px-2 text-sm" />
              <Boton tamano="compacto" variante="secundario" info="Copia el enlace. Ábrelo en una ventana privada para no cerrar tu sesión del equipo." onClick={async () => { try { await navigator.clipboard.writeText(hecho.enlace); setCopiado(true) } catch { /* se puede copiar a mano */ } }}>{copiado ? 'Copiado' : 'Copiar'}</Boton>
            </div>
          </div>
        )}
        {fallo && <p role="alert" className="text-sm font-bold text-rojo-oscuro">{fallo}</p>}
      </div>
    </div>
  )
}
