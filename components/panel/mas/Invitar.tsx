'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'
import InfoBoton from '@/components/ui/InfoBoton'
import { TituloSeccion } from '@/components/panel/ui'
import FormCompita from '@/components/panel/FormCompita'
import PersonaPrueba from '@/components/panel/mas/PersonaPrueba'
import { cuandoLinea } from '@/lib/panel-personas-tipos'
import type { InvitadoPendiente } from '@/lib/panel-invitaciones'

const INFO = 'Para sumar personas sin que se registren solas. A un cliente se le crea la cuenta y recibe un correo con su enlace de acceso. Para un compita se genera un enlace de registro que dura 3 días y que tú le mandas. Si el cliente ya está registrado no se le reinvita: que pida un enlace nuevo en la página de entrada.'
const CAMPO = 'min-h-9 w-full rounded-lg border border-borde bg-blanco px-2 text-sm'

// Invitar: un cliente por correo, o un enlace de registro para un compita. Las rutas piden el permiso "invitar" en el servidor.
export default function Invitar({ pendientes = [], puedeEliminar = false }: { pendientes?: InvitadoPendiente[]; puedeEliminar?: boolean }) {
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [cargando, setCargando] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null)
  const [enlace, setEnlace] = useState('')
  const [copiado, setCopiado] = useState(false)
  const [generando, setGenerando] = useState(false)
  const [falloEnlace, setFalloEnlace] = useState('')

  async function invitarCliente() {
    setCargando(true); setMsg(null)
    try {
      const r = await fetch('/api/admin/invitar-cliente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: nombre.trim(), email: correo.trim() }) })
      const j = await r.json().catch(() => null) as { ok?: boolean; error?: string } | null
      if (!r.ok || j?.ok === false) { setMsg({ ok: false, texto: j?.error ?? `Error ${r.status}` }); return }
      setMsg({ ok: true, texto: `Invitación enviada a ${correo.trim()}.` }); setNombre(''); setCorreo('')
    } catch { setMsg({ ok: false, texto: 'Sin conexión. No se envió nada: inténtalo otra vez.' }) } finally { setCargando(false) }
  }

  // Reenviar a un invitado que no se activó: la misma ruta de invitar, que ahora le manda un enlace nuevo en vez de rechazarlo.
  const [reenviando, setReenviando] = useState<string | null>(null)
  const [msgReenvio, setMsgReenvio] = useState<{ ok: boolean; texto: string } | null>(null)
  async function reenviar(p: InvitadoPendiente) {
    setReenviando(p.id); setMsgReenvio(null)
    try {
      const r = await fetch('/api/admin/invitar-cliente', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre: p.nombre, email: p.correo }) })
      const j = await r.json().catch(() => null) as { ok?: boolean; error?: string } | null
      setMsgReenvio(!r.ok || j?.ok === false ? { ok: false, texto: j?.error ?? `Error ${r.status}` } : { ok: true, texto: `Invitación reenviada a ${p.correo}.` })
    } catch { setMsgReenvio({ ok: false, texto: 'Sin conexión. No se envió nada: inténtalo otra vez.' }) } finally { setReenviando(null) }
  }

  // Quitar de la lista a un invitado que nunca respondió: su enlace deja de servir y el correo queda libre para invitarlo otra vez.
  const router = useRouter()
  const [porQuitar, setPorQuitar] = useState<string | null>(null)
  const [quitando, setQuitando] = useState(false)
  async function quitar(p: InvitadoPendiente) {
    setQuitando(true); setMsgReenvio(null)
    try {
      const r = await fetch('/api/admin/eliminar-cliente', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ usuario_id: p.id }) })
      const j = await r.json().catch(() => null) as { ok?: boolean; error?: string } | null
      if (!r.ok || j?.ok === false) { setMsgReenvio({ ok: false, texto: j?.error ?? `Error ${r.status}` }); return }
      setMsgReenvio({ ok: true, texto: `Se eliminó la invitación de ${p.nombre || p.correo}.` }); setPorQuitar(null); router.refresh()
    } catch { setMsgReenvio({ ok: false, texto: 'Sin conexión. No se eliminó nada: inténtalo otra vez.' }) } finally { setQuitando(false) }
  }

  async function generarEnlace() {
    setGenerando(true); setFalloEnlace(''); setCopiado(false)
    try {
      const r = await fetch('/api/admin/generar-invite', { method: 'POST' })
      const j = await r.json().catch(() => null) as { ok?: boolean; data?: { url?: string }; error?: string } | null
      if (!r.ok || !j?.data?.url) { setFalloEnlace(j?.error ?? `Error ${r.status}`); return }
      setEnlace(j.data.url)
    } catch { setFalloEnlace('Sin conexión: inténtalo otra vez.') } finally { setGenerando(false) }
  }

  return (
    <section className="max-w-3xl space-y-4">
      <p className="flex items-center gap-1 text-sm text-texto-medio">Suma a un cliente o a un compita sin que se registre solo.<InfoBoton que="Cómo funciona invitar" texto={INFO} /></p>

      <div className="space-y-2">
        <TituloSeccion>Invitar a un cliente</TituloSeccion>
        <div className="grid gap-2 rounded-xl border border-borde bg-blanco p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="text-xs text-texto-medio">Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={100} disabled={cargando} className={`${CAMPO} mt-1`} />
          </label>
          <label className="text-xs text-texto-medio">Correo
            <input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} disabled={cargando} className={`${CAMPO} mt-1`} />
          </label>
          <Boton tamano="compacto" cargando={cargando} disabled={!nombre.trim() || !correo.trim()} onClick={invitarCliente} info="Le envía por correo el enlace para activar su cuenta. Hasta que lo abra figura como invitado, no como cliente. Si ya está registrado, no se le reinvita.">Enviar invitación</Boton>
        </div>
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm font-bold ${msg.ok ? 'text-verde-oscuro' : 'text-rojo-oscuro'}`}>{msg.texto}</p>}
        {pendientes.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1"><h3 className="text-sm font-extrabold">Invitados sin activar ({pendientes.length})</h3><InfoBoton que="Qué son los invitados" texto="Ya recibieron su correo pero todavía no lo abren ni activan su cuenta. No cuentan como clientes hasta entonces. Si lo perdieron, reenvíales la invitación: el enlace anterior deja de servir." /></div>
            <ul className="divide-y divide-borde rounded-xl border border-borde bg-blanco">
              {pendientes.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                  <span className="min-w-40 flex-1 text-sm"><b>{p.nombre || 'Sin nombre'}</b> <span className="text-texto-sutil">· invitado {cuandoLinea(p.invitado)}</span></span>
                  <Boton tamano="compacto" variante="secundario" cargando={reenviando === p.id} onClick={() => reenviar(p)} info="Le manda otra vez el correo con un enlace nuevo. El enlace anterior deja de servir.">Reenviar</Boton>
                  {puedeEliminar && porQuitar !== p.id && <Boton tamano="compacto" variante="secundario" onClick={() => setPorQuitar(p.id)} info="Quita a esta persona de la lista de invitados. Antes te pide confirmar.">Eliminar</Boton>}
                  {porQuitar === p.id && (
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <span className="text-sm text-texto-medio">¿Eliminar esta invitación? Su enlace deja de servir.</span>
                      <Boton tamano="compacto" variante="peligro" cargando={quitando} onClick={() => quitar(p)} info="Elimina la invitación ahora.">Sí, eliminar</Boton>
                      <Boton tamano="compacto" variante="secundario" onClick={() => setPorQuitar(null)} info="Cierra esto sin eliminar nada.">No</Boton>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {msgReenvio && <p role={msgReenvio.ok ? 'status' : 'alert'} className={`text-sm font-bold ${msgReenvio.ok ? 'text-verde-oscuro' : 'text-rojo-oscuro'}`}>{msgReenvio.texto}</p>}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1"><TituloSeccion>Enlace de registro para un compita</TituloSeccion><InfoBoton que="Qué es esto" texto="Genera un enlace de un solo uso, válido 3 días, que lleva al formulario de registro del compita. Tú se lo mandas por el canal que prefieras." /></div>
        <div className="space-y-2 rounded-xl border border-borde bg-blanco p-3">
          <Boton tamano="compacto" variante="secundario" cargando={generando} onClick={generarEnlace} info="Crea un enlace nuevo de registro de compita, válido 3 días. Cada vez que lo pulsas se crea uno distinto.">Generar enlace</Boton>
          {enlace && (
            <div className="flex flex-wrap items-center gap-2">
              <input readOnly value={enlace} aria-label="Enlace de registro" onFocus={(e) => e.currentTarget.select()} className={`${CAMPO} min-w-56 flex-1`} />
              <Boton tamano="compacto" variante="secundario" info="Copia el enlace para pegarlo en un mensaje." onClick={async () => { try { await navigator.clipboard.writeText(enlace); setCopiado(true) } catch { /* sin permiso: se puede copiar a mano */ } }}>{copiado ? 'Copiado' : 'Copiar'}</Boton>
            </div>
          )}
          {falloEnlace && <p role="alert" className="text-sm font-bold text-rojo-oscuro">{falloEnlace}</p>}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1"><TituloSeccion>Registrar un compita a mano</TituloSeccion><InfoBoton que="Cuándo usarlo" texto="Para dar de alta a un compita cuando ya tienes sus datos (por ejemplo, tras una entrevista) sin esperar a que llene el formulario. Queda inactivo y sin verificar: verifícalo y actívalo desde su ficha en Personas. Si pones su correo, recibe la bienvenida." /></div>
        <div className="rounded-xl border border-borde bg-blanco p-3"><FormCompita modo="registrar" /></div>
      </div>

      <PersonaPrueba />
    </section>
  )
}
