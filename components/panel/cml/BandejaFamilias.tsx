'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, CalendarClock, Check, ChevronRight, CircleCheck, History, MessageCircle, RefreshCw, Search, Sparkles } from 'lucide-react'
import { Encabezado } from '@/components/panel/ui'
import { MOTIVOS_PERDIDA, cerradoCml, hitosContactoCml, minutosDesdeAlta, prioridadCml, ultimoContactoCml, type BandejaCml, type CanalCml, type LeadCml, type OpcionesCml } from '@/lib/cml-tipos'

const filtros = ['Vencido', 'Hoy', 'Nuevo', 'Por calificar', 'Sin fecha', 'Programado', 'Cerrado'] as const
const nombres: Record<string, string> = { Vencido: 'Vencidos', Hoy: 'Para hoy', Nuevo: 'Nuevos', 'Por calificar': 'Por calificar' }
const color: Record<string, string> = { Vencido: 'bg-rose-100 text-rose-900', Hoy: 'bg-blue-100 text-blue-900', Nuevo: 'bg-teal-100 text-teal-900', 'Por calificar': 'bg-amber-100 text-amber-950' }
const input = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-2 focus:outline-teal-700'
const fechaBreve = (fecha: string) => fecha ? fecha.split('-').reverse().join('/') : '—'
const columnas = 'grid grid-cols-[minmax(0,1.15fr)_minmax(0,0.9fr)_minmax(0,1fr)_1rem] items-center gap-2 px-3'
const claveOperador = 'compaz.cml.operador'

export default function BandejaFamilias({ datos, recargar, cargarFicha }: { datos: BandejaCml; recargar: () => Promise<void>; cargarFicha: (id: string) => Promise<LeadCml> }) {
  const [filtro, setFiltro] = useState('Todos')
  const [responsable, setResponsable] = useState<string | null>(null)
  const [campana, setCampana] = useState<string | null>(null)
  const [busqueda, setBusqueda] = useState('')
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [aviso, setAviso] = useState('')
  const [detalle, setDetalle] = useState<{ id: string; lead?: LeadCml; error?: boolean } | null>(null)
  const [recargaFicha, setRecargaFicha] = useState(0)
  useEffect(() => {
    if (!seleccion) return
    let vigente = true
    void cargarFicha(seleccion).then(lead => { if (vigente) setDetalle({ id: seleccion, lead }) }, () => { if (vigente) setDetalle({ id: seleccion, error: true }) })
    return () => { vigente = false }
  }, [seleccion, cargarFicha, recargaFicha])
  useEffect(() => {
    if (seleccion) return
    const t = window.setInterval(() => { if (document.visibilityState === 'visible') void recargar() }, 60000)
    return () => window.clearInterval(t)
  }, [recargar, seleccion])
  const hoy = datos.estado === 'lista' ? datos.hoy : ''
  const filas = datos.estado === 'lista' ? datos.leads.map(lead => (detalle?.id === lead.id ? detalle.lead : undefined) ?? lead) : []
  const campanas = [...new Set(filas.map(f => f.campana).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))
  const cartera = filas.filter(f => (responsable === null || f.responsable === responsable) && (campana === null || f.campana === campana))
  const q = busqueda.trim().toLocaleLowerCase('es')
  const visibles = cartera.filter(f => (filtro === 'Todos' || prioridadCml(f, hoy) === filtro) && `${f.nombre} ${f.id} ${f.campana} ${f.origen} ${f.medio} ${f.ubicacion}`.toLocaleLowerCase('es').includes(q))
    .sort((a, b) => filtros.indexOf(prioridadCml(a, hoy)) - filtros.indexOf(prioridadCml(b, hoy)) || a.fecha.localeCompare(b.fecha) || a.nombre.localeCompare(b.nombre, 'es'))
  const lead = seleccion && detalle?.id === seleccion ? detalle.lead : null
  function actualizar(fichaNueva?: LeadCml | null) {
    if (fichaNueva) setDetalle({ id: fichaNueva.id, lead: fichaNueva })
    else if (seleccion) setRecargaFicha(n => n + 1)
    void recargar()
  }

  return <section className="space-y-5 text-slate-900">
    <header className="grid items-center gap-4 xl:grid-cols-[minmax(12rem,0.8fr)_minmax(0,1.7fr)]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2"><Encabezado titulo={<span className="text-3xl font-bold tracking-tight">CML · Familias</span>} />
        <button type="button" aria-label="Actualizar bandeja" title="Actualizar bandeja" onClick={() => actualizar()} className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"><RefreshCw size={16} aria-hidden /></button></div>
      {datos.estado === 'lista' && <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Prioridades de atención">
        {(['Nuevo', 'Vencido', 'Hoy', 'Por calificar'] as const).map(clave => <button type="button" key={clave} aria-pressed={filtro === clave} onClick={() => setFiltro(filtro === clave ? 'Todos' : clave)} className={`rounded-xl border bg-white px-2 py-2.5 text-center shadow-sm hover:bg-slate-50 ${filtro === clave ? 'border-teal-700 ring-1 ring-teal-700' : 'border-slate-200'}`}>
          <span className="block text-xs font-semibold text-slate-600">{nombres[clave]}</span><span className={`mt-1 block text-2xl font-bold tabular-nums ${clave === 'Vencido' ? 'text-rose-800' : ''}`}>{cartera.filter(f => prioridadCml(f, hoy) === clave).length}</span>
        </button>)}
      </div>}
    </header>
    {datos.estado !== 'lista' ? <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{datos.estado === 'cargando' ? 'Cargando familias…' : datos.estado === 'sin_configurar' ? 'La conexión con el Centro de Mando está pendiente.' : 'No se pudo cargar la bandeja. Puedes volver a intentar con Actualizar.'}</div> : <>
      {aviso && <p role="status" className="flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-950"><Check size={16} aria-hidden />{aviso}</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.15fr)]">
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
            <label className="relative w-full"><span className="sr-only">Buscar familia o campaña</span><Search size={16} aria-hidden className="absolute left-3 top-3 text-slate-500" /><input className={`${input} mt-0 pl-9`} placeholder="Buscar familia o campaña" value={busqueda} onChange={e => setBusqueda(e.target.value)} /></label>
            <div className="flex w-full flex-wrap gap-1 border-b border-slate-100 pb-2" aria-label="Responsable">
              {[['Todos', null], ...datos.opciones.responsables.filter(Boolean).map(nombre => [nombre, nombre]), ['Sin asignar', '']].map(([etiqueta, valor]) => <button type="button" key={etiqueta} aria-pressed={responsable === valor} onClick={() => { setResponsable(valor); setSeleccion(null) }} className={`rounded-md px-2 py-1.5 text-xs font-semibold ${responsable === valor ? 'bg-teal-100 text-teal-950' : 'text-slate-600 hover:bg-slate-100'}`}>{etiqueta}</button>)}
            </div>
            <label className="text-sm"><span className="sr-only">Filtrar por atención</span><select className={`${input} mt-0`} value={filtro} onChange={e => setFiltro(e.target.value)}><option>Todos</option>{filtros.map(f => <option key={f} value={f}>{nombres[f] ?? f}</option>)}</select></label>
            <label className="min-w-0 max-w-full text-sm"><span className="sr-only">Filtrar por campaña</span><select className={`${input} mt-0 max-w-full`} value={campana === null ? 'todas' : `campana:${campana}`} onChange={e => { setCampana(e.target.value === 'todas' ? null : e.target.value.slice('campana:'.length)); setSeleccion(null) }}><option value="todas">Todas las campañas</option><option value="campana:">Sin campaña</option>{campanas.map(nombre => <option key={nombre} value={`campana:${nombre}`}>{nombre}</option>)}</select></label>
          </div>
          <div aria-hidden className={`${columnas} bg-slate-50 py-2 text-[11px] font-semibold text-slate-600`}><span>Familia</span><span>Estado / responsable</span><span>Próxima acción</span><span /></div>
          {visibles.length === 0 ? <p className="p-4 text-sm text-slate-600">No hay familias para este filtro.</p> : <ul className="divide-y divide-slate-100">
            {visibles.map(f => { const p = prioridadCml(f, hoy); return <li key={f.id}><button type="button" aria-pressed={seleccion === f.id} onClick={() => { setSeleccion(f.id); setAviso('') }} className={`${columnas} w-full py-2.5 text-left hover:bg-slate-50 ${seleccion === f.id ? 'bg-teal-50' : p === 'Vencido' ? 'bg-rose-50' : ''}`}>
              <span className="min-w-0"><span className="block break-words text-xs font-bold sm:text-sm">{f.nombre || f.id}</span><span className={`mt-1 inline-block rounded px-1 text-[10px] font-bold ${color[p] ?? 'bg-slate-100 text-slate-700'}`}>{p}</span></span>
              <span className="min-w-0 text-xs"><span className="block break-words font-semibold">{f.estado}</span><span className="text-slate-600">{f.responsable || 'Sin asignar'}</span></span>
              <span className="min-w-0 text-xs text-slate-700"><span className="block truncate">{f.accion || '—'}</span>{f.fecha && <span className="block tabular-nums">{fechaBreve(f.fecha)}</span>}</span><ChevronRight size={15} aria-hidden className="text-slate-500" />
            </button></li> })}
          </ul>}
        </div>
        {lead && <FichaLead key={`${lead.id}:${lead.revision}`} lead={lead} opciones={datos.opciones} actualizar={actualizar} cerrar={() => setSeleccion(null)} guardado={fichaNueva => { setAviso('Seguimiento guardado.'); actualizar(fichaNueva) }} />}
        {!lead && <div role="status" className={`${seleccion ? 'flex' : 'hidden lg:flex'} min-h-48 items-center justify-center rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600`}>{seleccion ? detalle?.id === seleccion && detalle.error ? 'No se pudo cargar la ficha. Vuelve a intentar con Actualizar.' : 'Cargando ficha…' : 'Selecciona una familia para ver su seguimiento.'}</div>}
      </div>
    </>}
  </section>
}

type SeguimientoCml = Pick<LeadCml, 'estado' | 'accion' | 'fecha'> & Partial<Pick<LeadCml, 'calificacion' | 'responsable'>> & { motivo?: string }
type ActualizarCml = (lead?: LeadCml | null) => void

function FichaLead({ lead, opciones, actualizar, cerrar, guardado }: { lead: LeadCml; opciones: OpcionesCml; actualizar: ActualizarCml; cerrar: () => void; guardado: ActualizarCml }) {
  const ficha = useRef<HTMLElement>(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  const [editarDatos, setEditarDatos] = useState(false)
  const [estadoElegido, setEstadoElegido] = useState(lead.estado)
  const perdido = estadoElegido === 'Perdido'
  useEffect(() => { ficha.current?.focus() }, [])
  async function guardar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const datos = new FormData(e.currentTarget)
    const estado = String(datos.get('estado'))
    const campos: SeguimientoCml = estado === 'Perdido'
      ? { estado, accion: '', fecha: '', motivo: String(datos.get('motivo') ?? '') }
      : { estado, accion: String(datos.get('accion')).trim(), fecha: String(datos.get('fecha')) }
    if (editarDatos) {
      const calificacion = datos.get('calificacion')
      const responsable = datos.get('responsable')
      if (typeof calificacion === 'string' && calificacion !== lead.calificacion) campos.calificacion = calificacion
      if (typeof responsable === 'string' && responsable !== lead.responsable) campos.responsable = responsable
    }
    if (campos.estado === 'Perdido' ? !campos.motivo : !campos.accion || !campos.fecha) { setError(campos.estado === 'Perdido' ? 'Indica el motivo por el que se pierde este lead.' : 'Indica la próxima acción y su fecha: ningún lead abierto se queda sin siguiente paso.'); return }
    setGuardando(true)
    setError('')
    try {
      const respuesta = await fetch('/api/admin/cml', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...campos, operacion: 'seguimiento', id: lead.id, revision: lead.revision }) })
      const resultado = await respuesta.json()
      if (!respuesta.ok || resultado.ok !== true) setError(resultado.error ?? 'No se pudo guardar.')
      else { setEditarDatos(false); guardado(resultado.data?.lead) }
    } catch { setError('No se pudo confirmar el guardado. Actualiza la bandeja antes de reintentar.') }
    finally { setGuardando(false) }
  }
  return <aside ref={ficha} tabIndex={-1} className="order-first rounded-xl border border-slate-200 bg-white p-4 shadow-sm outline-none sm:p-5 lg:order-none" aria-label="Ficha de familia">
    <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold text-slate-500">{lead.id}</p><h2 className="text-2xl font-bold tracking-tight">{lead.nombre || 'Familia'}</h2>{lead.ubicacion && <p className="mt-1 text-sm text-slate-600">{lead.ubicacion}</p>}</div>
      <button type="button" onClick={cerrar} className="rounded-lg px-2 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100">Cerrar</button></div>
    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-700 sm:grid-cols-3" aria-label="Atribución de campaña">
      {[['Origen', lead.origen], ['Medio', lead.medio], ['Campaña', lead.campana]].map(([etiqueta, valor]) => <div key={etiqueta} className="min-w-0 rounded-lg bg-slate-50 px-2.5 py-2"><dt className="font-semibold">{etiqueta}</dt><dd className="mt-0.5 break-words">{valor || 'Sin registrar'}</dd></div>)}
    </dl>
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {lead.whatsapp && <a href={lead.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-teal-700 px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50"><MessageCircle size={16} aria-hidden /> WhatsApp <ArrowUpRight size={15} aria-hidden /></a>}
      {lead.fecha && <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600"><CalendarClock size={15} aria-hidden /> {fechaBreve(lead.fecha)}</span>}
    </div>
    <HistorialLead lead={lead} opciones={opciones} actualizar={actualizar} />
    <ConversionLead lead={lead} actualizar={actualizar} />
    {lead.estado === 'Perdido' && lead.motivoPerdida && <p className="mt-4 text-sm text-slate-700">Perdido · {lead.motivoPerdida}</p>}
    {lead.estado === 'Cliente' ? <p className="mt-4 text-sm text-slate-700">Cliente con pago registrado. Consulta su seguimiento en Personas.</p> : <form onSubmit={guardar} className="mt-4 space-y-3 border-t border-slate-200 pt-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm"><div><dt className="text-xs text-slate-600">Responsable</dt><dd className="font-semibold">{lead.responsable || 'Sin asignar'}</dd></div><div><dt className="text-xs text-slate-600">Calificación</dt><dd className="font-semibold">{lead.calificacion || 'Pendiente'}</dd></div></dl>
        <button type="button" aria-expanded={editarDatos} onClick={() => setEditarDatos(!editarDatos)} className="mt-2 rounded px-1 py-1 text-xs font-semibold text-teal-900 hover:bg-teal-100">{editarDatos ? 'Cancelar edición de asignación y calificación' : 'Editar asignación y calificación'}</button>
      </div>
      {editarDatos && <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm font-semibold">Responsable<select className={input} name="responsable" defaultValue={lead.responsable}>
        {!opciones.responsables.includes(lead.responsable) && <option value={lead.responsable} disabled>{lead.responsable || 'Sin asignar'}</option>}
        {opciones.responsables.map(nombre => <option key={nombre} value={nombre}>{nombre || 'Sin asignar'}</option>)}
      </select></label>
        <label className="text-sm font-semibold">Calificación<select className={input} name="calificacion" defaultValue={lead.calificacion}>{!opciones.calificaciones.includes(lead.calificacion) && <option value={lead.calificacion} disabled>{lead.calificacion || 'Pendiente'}</option>}{opciones.calificaciones.map(c => <option key={c} value={c}>{c || 'Pendiente'}</option>)}</select></label>
      </div>}
      <label className="block text-sm font-semibold">Estado<select key={lead.estado} className={input} name="estado" value={estadoElegido} onChange={e => setEstadoElegido(e.target.value)}>{opciones.estados.filter(s => s !== 'Cliente').map(s => <option key={s}>{s}</option>)}</select></label>
      {perdido ? <label className="block text-sm font-semibold">Motivo de pérdida<select className={input} name="motivo" required defaultValue={lead.motivoPerdida ?? ''}><option value="" disabled>Elige un motivo</option>{MOTIVOS_PERDIDA.map(m => <option key={m}>{m}</option>)}</select></label>
        : <label className="block text-sm font-semibold">Próxima acción<textarea className={input} rows={2} name="accion" required defaultValue={lead.accion} maxLength={400} /></label>}
      <div className="grid gap-3 sm:grid-cols-2">
        {perdido ? <div /> : <label className="text-sm font-semibold">Fecha próxima<input className={input} type="date" name="fecha" required defaultValue={lead.fecha} /></label>}
        <div className="text-sm font-semibold">Último contacto<p className="mt-1 rounded-lg bg-slate-50 px-3 py-2 font-normal text-slate-700">{fechaBreve(ultimoContactoCml(lead))}</p></div>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-rose-800">{error}</p>}
      <div className="flex justify-end"><button type="submit" disabled={guardando} className="rounded-lg bg-teal-950 px-4 py-2 text-sm font-bold text-white hover:bg-teal-900 disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar seguimiento'}</button></div>
    </form>}
  </aside>
}

function ConversionLead({ lead, actualizar }: { lead: LeadCml; actualizar: ActualizarCml }) {
  const [abierto, setAbierto] = useState(false)
  const [confirmado, setConfirmado] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState('')
  if (lead.estado === 'Cliente') return <p role="status" className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-950"><CircleCheck size={19} aria-hidden /> Cliente {lead.conversion && `· ${fechaBreve(lead.conversion)}`}</p>

  async function convertir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!confirmado || guardando) return
    setGuardando(true)
    setError('')
    try {
      const res = await fetch('/api/admin/cml', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operacion: 'conversion', id: lead.id, confirmarPago: true }) })
      const dato = await res.json()
      if (!res.ok || !dato.ok) { setError(dato.error ?? 'No se pudo guardar la conversión.'); return }
      setAbierto(false)
      setConfirmado(false)
      actualizar(dato.data?.lead)
    } catch { setError('No se pudo confirmar el guardado. Actualiza la ficha antes de reintentar.') }
    finally { setGuardando(false) }
  }

  return <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
    {abierto ? <form onSubmit={convertir} className="space-y-3" aria-label="Confirmar primer pago">
      <p className="text-sm font-bold text-emerald-950">¿Se recibió y verificó el primer pago?</p>
      <label className="flex items-start gap-2 text-sm text-emerald-950"><input type="checkbox" checked={confirmado} onChange={e => setConfirmado(e.target.checked)} className="mt-1 accent-emerald-700" /> Recibí y verifiqué el primer pago de esta familia.</label>
      {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
      <div className="flex flex-wrap gap-2"><button type="submit" disabled={!confirmado || guardando} className="rounded-lg bg-emerald-800 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">{guardando ? 'Guardando…' : 'Confirmar y convertir'}</button><button type="button" disabled={guardando} onClick={() => { setAbierto(false); setConfirmado(false); setError('') }} className="px-2 text-sm font-semibold text-emerald-950">Cancelar</button></div>
    </form> : <button type="button" onClick={() => setAbierto(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800"><Sparkles size={17} aria-hidden /> Marcar como cliente (primer pago confirmado)</button>}
  </div>
}

function HistorialLead({ lead, opciones, actualizar }: { lead: LeadCml; opciones: OpcionesCml; actualizar: ActualizarCml }) {
  const [canal, setCanal] = useState<CanalCml | null>(null)
  const [operador, setOperador] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState('')
  const contactos = [...(lead.historial ?? [])].sort((a, b) => a.fecha.localeCompare(b.fecha))
  const { primerIntento, primeraRespuesta } = hitosContactoCml(contactos)
  const tiempoIntento = minutosDesdeAlta(lead.ingresoExacto, primerIntento?.fecha)
  const tiempoRespuesta = minutosDesdeAlta(lead.ingresoExacto, primeraRespuesta?.fecha)
  const llamadas = contactos.filter(c => c.canal === 'Llamada').length
  const whatsapps = contactos.length - llamadas
  let intento = 0
  const actividades = contactos.map(c => ({ ...c, titulo: c.canal === 'Llamada' ? `Llamada ${++intento}` : 'WhatsApp' }))
  const operadores = opciones.responsables.filter(Boolean)
  const operadorValido = operadores.includes(operador)
  const abierto = !cerradoCml(lead.estado)

  function abrirContacto(c: CanalCml) {
    let recordado = operador
    try { recordado = localStorage.getItem(claveOperador) ?? recordado } catch { /* El formulario también funciona sin almacenamiento. */ }
    setOperador(operadores.includes(recordado) ? recordado : '')
    setCanal(c)
    setAviso('')
  }

  function elegirOperador(valor: string) {
    setOperador(valor)
    try {
      if (valor) localStorage.setItem(claveOperador, valor)
      else localStorage.removeItem(claveOperador)
    } catch { /* La elección sigue disponible en el formulario actual. */ }
  }
  async function registrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!canal || guardando || !operadorValido) return
    const campos = new FormData(e.currentTarget)
    const resultado = String(campos.get('resultado'))
    const nota = String(campos.get('nota')).trim()
    const proximaAccion = String(campos.get('proximaAccion') ?? '').trim()
    const fechaProxima = String(campos.get('fechaProxima') ?? '')
    if (abierto && (!proximaAccion || !fechaProxima)) { setAviso('Indica el siguiente paso y su fecha: ningún lead abierto se queda sin siguiente paso.'); return }
    setGuardando(true)
    setAviso('')
    try {
      const res = await fetch('/api/admin/cml', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operacion: 'contacto', id: lead.id, operador, canal, resultado, nota, ...(abierto ? { proximaAccion, fechaProxima } : {}) }) })
      const dato = await res.json()
      if (!res.ok || !dato.ok) { setAviso(dato.error ?? 'No se pudo registrar.'); return }
      actualizar(dato.data?.lead)
      setCanal(null)
      setAviso('Contacto registrado.')
    } catch { setAviso('No se pudo confirmar. Actualiza la ficha y revisa la bitácora antes de reintentar.') }
    finally { setGuardando(false) }
  }
  const hechos = [
    { id: 'ingreso', fecha: lead.ingreso, titulo: 'Lead recibido' },
    { id: 'contacto-legacy', fecha: lead.ultimoContacto, titulo: 'Contacto registrado antes de la bitácora' },
    { id: 'conversion', fecha: lead.estado === 'Cliente' ? lead.conversion : '', titulo: 'Primer pago confirmado' },
  ].filter(h => h.fecha)
  const diaLocal = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
  const lineaDeTiempo = [
    ...hechos.map(h => ({ ...h, dia: h.fecha, detalle: null })),
    ...actividades.map(h => ({ id: h.id, fecha: h.fecha, titulo: h.titulo, dia: diaLocal.format(new Date(h.fecha)), detalle: h })),
  ].sort((a, b) => b.dia.localeCompare(a.dia) || b.fecha.localeCompare(a.fecha))
  return <section className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-3 py-3" aria-label="Historial de acciones">
    <h3 className="flex items-center gap-1.5 text-sm font-bold"><History size={15} aria-hidden /> Historial de acciones</h3>
    <div className="mt-3 rounded-lg border border-sky-200/70 bg-sky-50 px-3 py-3" role="group" aria-label="Resumen de contacto">
    <div className="flex flex-wrap gap-2 text-xs font-medium" aria-label="Intentos registrados"><span>{whatsapps} WhatsApp</span><span>·</span><span>{llamadas} {llamadas === 1 ? 'llamada' : 'llamadas'}</span></div>
    {lead.ingresoExacto && <p className="mt-2 text-xs text-slate-700"><strong>Lead recibido</strong> · <time dateTime={lead.ingresoExacto}>{new Date(lead.ingresoExacto).toLocaleString('es-VE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' })}</time></p>}
    {primerIntento && <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-700">
      <div><dt className="font-semibold">Primer intento registrado</dt><dd>{new Date(primerIntento.fecha).toLocaleString('es-VE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' })} · {primerIntento.canal}</dd></div>
      <div><dt className="font-semibold">Primera respuesta registrada</dt><dd>{primeraRespuesta ? `${new Date(primeraRespuesta.fecha).toLocaleString('es-VE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' })} · ${primeraRespuesta.canal}` : 'Sin respuesta registrada'}</dd></div>
      {tiempoIntento !== null && <div><dt className="font-semibold">Del lead recibido al primer intento</dt><dd>{tiempoIntento.toLocaleString('es-VE')} min</dd></div>}
      {tiempoRespuesta !== null && <div><dt className="font-semibold">Del lead recibido a la primera respuesta</dt><dd>{tiempoRespuesta.toLocaleString('es-VE')} min</dd></div>}
    </dl>}
    </div>
    {lineaDeTiempo.length === 0 ? <p className="mt-2 text-xs text-slate-600">Sin acciones fechadas.</p> : <ol className="mt-2 max-h-56 space-y-2 overflow-y-auto" aria-label="Historial del más reciente al más antiguo">
      {lineaDeTiempo.map((c, indice) => <li key={c.id} className={`rounded-md border p-2 text-xs ${indice === 0 ? 'border-teal-300 bg-teal-50' : 'border-slate-200 bg-white'}`}><div className="flex flex-wrap justify-between gap-x-2"><strong>{c.titulo}{c.detalle && ` · ${c.detalle.resultado}`}</strong><time dateTime={c.fecha}>{c.detalle ? new Date(c.fecha).toLocaleString('es-VE', { timeZone: 'America/New_York', dateStyle: 'short', timeStyle: 'short' }) : fechaBreve(c.fecha)}</time></div>{c.detalle && <p className="break-words text-slate-600">{c.detalle.operador}</p>}{c.detalle?.nota && <p className="mt-1 whitespace-pre-wrap break-words">{c.detalle.nota}</p>}</li>)}
    </ol>}
    {lead.accion && lead.fecha && <p className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-700"><strong>Programado</strong> · {lead.accion} · <time dateTime={lead.fecha}>{fechaBreve(lead.fecha)}</time></p>}
    {!canal && <div className="mt-3 flex flex-wrap gap-2">{opciones.canales.map(c => <button key={c} type="button" onClick={() => abrirContacto(c)} className="rounded-md border border-teal-700 bg-white px-2 py-1.5 text-xs font-semibold text-teal-950">Registrar {c}</button>)}</div>}
    {canal && <form onSubmit={registrar} className="mt-3 space-y-2 border-t border-slate-200 pt-2" aria-label={`Registrar ${canal}`}>
      <label className="block text-xs font-semibold">Operador<select className={input} name="operador" required value={operadorValido ? operador : ''} onChange={e => elegirOperador(e.target.value)}><option value="">Selecciona un operador</option>{operadores.map(nombre => <option key={nombre}>{nombre}</option>)}</select></label>
      <label className="block text-xs font-semibold">Resultado de {canal}<select className={input} name="resultado" required>{opciones.resultados.map(r => <option key={r}>{r}</option>)}</select></label>
      <label className="block text-xs font-semibold">Nota del contacto<textarea className={input} name="nota" rows={2} maxLength={400} /></label>
      {abierto && <div className="grid gap-2 rounded-md border border-teal-200 bg-teal-50 p-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <label className="block text-xs font-semibold text-teal-950">Siguiente paso<input className={input} name="proximaAccion" required maxLength={400} defaultValue={lead.accion} placeholder="Ej.: enviar propuesta por WhatsApp" /></label>
        <label className="block text-xs font-semibold text-teal-950">Fecha<input className={input} type="date" name="fechaProxima" required /></label>
      </div>}
      <div className="flex gap-2"><button type="submit" disabled={guardando || !operadorValido} className="rounded-md bg-teal-950 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{guardando ? 'Guardando…' : 'Registrar contacto'}</button><button type="button" disabled={guardando} onClick={() => setCanal(null)} className="px-2 text-xs font-semibold">Cancelar</button></div>
    </form>}
    {aviso && <p role="status" className="mt-2 text-xs text-slate-700">{aviso}</p>}
  </section>
}
