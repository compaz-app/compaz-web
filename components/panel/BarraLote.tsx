'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'
import DialogoPanel from '@/components/panel/DialogoPanel'
import { MAX_ELIMINAR_LOTE_UI } from '@/lib/panel-lote'

interface Resultado { id: string; ok: boolean; motivo?: string }

// Barra de selección en lote (solo administrador): aparece al marcar casillas. Elimina con las mismas reglas que la ficha, una por una; al terminar
// dice cuántas salieron y por qué falló cada una que no.
export default function BarraLote({ tipo, elegidos, nombres, alLimpiar }: { tipo: 'cliente' | 'compita'; elegidos: string[]; nombres: Record<string, string>; alLimpiar: () => void }) {
  const router = useRouter()
  const [abierto, setAbierto] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState('')
  const [borrar, setBorrar] = useState(false)
  const [res, setRes] = useState<{ eliminadas: number; fallidas: Resultado[] } | null>(null)
  const n = elegidos.length
  const demasiadas = n > MAX_ELIMINAR_LOTE_UI
  const plural = tipo === 'cliente' ? (n === 1 ? 'cliente' : 'clientes') : (n === 1 ? 'compita' : 'compitas')

  async function eliminar() {
    setCargando(true); setError('')
    try {
      const r = await fetch('/api/admin/eliminar-lote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo, ids: elegidos, borrar_datos: borrar }) })
      const j = await r.json().catch(() => null) as { ok?: boolean; error?: string; data?: { eliminadas: number; resultados: Resultado[] } } | null
      if (!r.ok || j?.ok === false || !j?.data) { setError(j?.error ?? `Error ${r.status}`); return }
      setRes({ eliminadas: j.data.eliminadas, fallidas: j.data.resultados.filter((x) => !x.ok) })
      router.refresh()
    } catch { setError('Sin conexión. Puede que no se haya eliminado nada: revisa la lista.') } finally { setCargando(false) }
  }
  function cerrar() { setAbierto(false); if (res) { setRes(null); alLimpiar() } setError(''); setBorrar(false) }

  if (n === 0 && !abierto) return null
  return (
    <>
      {n > 0 && !res && (
        <div className="sticky bottom-3 z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-morado-medio bg-blanco px-3 py-2 shadow-lg">
          <span className="text-sm font-bold">{n} {plural} {n === 1 ? 'elegido' : 'elegidos'}</span>
          <span className="flex items-center gap-2">
            <Boton tamano="chico" variante="fantasma" info="Quita todas las casillas marcadas sin cambiar nada." onClick={alLimpiar}>Quitar selección</Boton>
            <Boton tamano="chico" variante="peligro" info="Elimina las cuentas elegidas, una por una, con las mismas reglas que la ficha. Pide confirmar antes y no se puede deshacer." onClick={() => setAbierto(true)}>Eliminar ({n})</Boton>
          </span>
        </div>
      )}
      {abierto && (
        <DialogoPanel titulo={res ? 'Resultado' : `Eliminar ${n} ${plural}`} onCerrar={cerrar}>
          {res ? (
            <div className="mt-2 space-y-2 text-sm">
              <p>Eliminadas {res.eliminadas}{res.fallidas.length > 0 ? `, no se pudieron ${res.fallidas.length}` : ''}.</p>
              {res.fallidas.length > 0 && <ul className="space-y-1 text-xs text-texto-medio">{res.fallidas.map((f) => <li key={f.id}><b>{nombres[f.id] || 'Sin nombre'}</b>: {f.motivo}</li>)}</ul>}
              <div className="flex justify-end pt-2"><Boton tamano="compacto" variante="primario" info="Cierra este resultado y vuelve a la lista." onClick={cerrar}>Listo</Boton></div>
            </div>
          ) : (
            <>
              <p className="mt-2 text-sm text-texto-medio">Vas a eliminar {n} {plural}. No se puede deshacer. Se cierra su acceso y se conserva su historial con la marca «(cuenta eliminada)». Cada cuenta queda anotada en Actividad.{tipo === 'cliente' ? ' Se cancelan sin costo sus visitas abiertas.' : ' Un compita con visitas abiertas no se elimina.'}</p>
              <ul className="mt-2 max-h-32 overflow-y-auto rounded-lg border border-borde bg-fondo-claro p-2 text-xs">
                {elegidos.slice(0, 10).map((id) => <li key={id}>{nombres[id] || 'Sin nombre'}</li>)}
                {n > 10 && <li className="text-texto-sutil">y {n - 10} más</li>}
              </ul>
              <label className="mt-3 flex items-start gap-2 rounded-lg border border-borde bg-fondo-claro p-2 text-xs text-texto-medio">
                <input type="checkbox" checked={borrar} onChange={(e) => setBorrar(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Las personas pidieron que se borren sus datos. Se anonimiza: se borran nombre, contacto y perfil. Quedan solo los pagos y las visitas, sin datos que las identifiquen.</span>
              </label>
              {demasiadas && <p role="alert" className="mt-2 text-sm font-bold text-rojo-oscuro">El máximo es {MAX_ELIMINAR_LOTE_UI} por vez. Quita {n - MAX_ELIMINAR_LOTE_UI} y vuelve a intentar.</p>}
              {error && <p role="alert" className="mt-2 text-sm font-bold text-rojo-oscuro">{error}</p>}
              <div className="mt-4 flex justify-end gap-2">
                <Boton tamano="compacto" variante="fantasma" info="Cierra esta ventana sin eliminar nada." onClick={cerrar}>Cancelar</Boton>
                <Boton tamano="compacto" variante="peligro" cargando={cargando} disabled={demasiadas} info="Elimina ahora las cuentas elegidas. No se puede deshacer y queda anotado quién lo hizo." onClick={eliminar}>{`Eliminar ${n}`}</Boton>
              </div>
            </>
          )}
        </DialogoPanel>
      )}
    </>
  )
}
