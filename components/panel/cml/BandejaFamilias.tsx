'use client'

// CML · Familias (v3). Diseño aprobado por Lucho el 22-dic-2026 (boceto «Bandeja y ficha»).
// Lo visible es lo mínimo para trabajar: quién se encarga, si se contactó, la próxima cita y las observaciones.
// Lo que sirve para medir (tiempos, intentos, canal, asignaciones, cierres) se guarda como eventos en el Historial
// del Centro de Mando y no se muestra aquí.
// Tiempo: la cita se agenda en la hora de la FAMILIA y cada operador la ve en la de su navegador (lib/cml-agenda.ts).

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { AlertCircle, Bell, CalendarDays, ChevronLeft, ChevronRight, Clock, Mail, MessageCircle, MessageSquareText, Phone, RefreshCw, X } from 'lucide-react'
import { Encabezado } from '@/components/panel/ui'
import type { BandejaCml, ContactoCml, LeadCml } from '@/lib/cml-tipos'
import {
  abiertoCml, citaParaOperador, diaCorto, diaLargo, fueraDeHorario, hora12, instanteDesdeLocal, momentoCita, ordenarMisFamilias,
  partesEnZona, sinResponsable, zonaFamilia, zonaNavegador,
} from '@/lib/cml-agenda'
import { esZonaEeuu, etiquetaZona, ZONAS_EEUU } from '@/lib/zona-telefono'

const claveOperador = 'compaz.cml.operador'
type Filtro = '' | 'nuevos' | 'vencidos' | 'hoy' | 'atrasadas'
const FILTROS: Filtro[] = ['nuevos', 'vencidos', 'hoy', 'atrasadas']
const filtroValido = (v: string | null): Filtro => ((FILTROS as string[]).includes(v ?? '') ? v as Filtro : '')
const titulos: Record<Filtro, string> = { '': 'Mis familias', nuevos: 'Filtro: nuevos sin responsable', vencidos: 'Filtro: más de 1 día sin responsable', hoy: 'Filtro: hoy, en orden de hora', atrasadas: 'Filtro: atrasadas, la más antigua primero' }
const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800'
const tarjeta = 'rounded-2xl border border-slate-200 bg-white p-4'
const etiqueta = 'text-xs font-bold uppercase tracking-wide text-slate-500'

type Envio = (cuerpo: Record<string, unknown>, clave: string) => Promise<{ ok: true; data: { lead: LeadCml | null; invitacion?: string; avisoInvitacion?: string } } | { ok: false; error: string }>

export default function BandejaFamilias({ datos, recargar, cargarFicha }: { datos: BandejaCml; recargar: () => Promise<void>; cargarFicha: (id: string) => Promise<LeadCml> }) {
  const params = useSearchParams()
  // El filtro y la ficha abierta se leen de la dirección UNA vez (al entrar o recargar) y desde ahí viven en el estado.
  // La dirección se actualiza con history.replaceState, sin navegar: el panel envuelve cada sección en un
  // <Suspense key={dirección}>, así que una navegación (router.replace) desmontaba la pantalla y volvía a pedir
  // todas las familias al abrir cada ficha. Tampoco se depende de que Next sincronice useSearchParams (en 1.13.1
  // no lo hizo y la ficha no se abría; incidente del 22-dic-2026).
  const [filtro, setFiltro] = useState<Filtro>(() => filtroValido(params.get('cml_f')))
  const [seleccion, setSeleccion] = useState<string | null>(() => params.get('cml_id') || null)
  const ponerUrl = useCallback((cambios: { cml_f?: string | null; cml_id?: string | null }) => {
    if ('cml_f' in cambios) setFiltro(filtroValido(cambios.cml_f ?? null))
    if ('cml_id' in cambios) setSeleccion(cambios.cml_id || null)
    const u = new URL(window.location.href)
    for (const [k, v] of Object.entries(cambios)) { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k) }
    if (u.href !== window.location.href) window.history.replaceState(window.history.state, '', u.href)
  }, [])

  // La primera pintura es «Cargando…» (sin horas), así que leer la zona del navegador aquí no descuadra la hidratación.
  const [zona] = useState(zonaNavegador)
  const [ahora, setAhora] = useState(() => Date.now())
  useEffect(() => { const t = window.setInterval(() => setAhora(Date.now()), 60_000); return () => window.clearInterval(t) }, [])
  const hoy = partesEnZona(ahora, zona).dia

  const responsables = datos.estado === 'lista' ? datos.opciones.responsables.filter(Boolean) : []
  const [yoElegido, setYo] = useState(() => { try { return localStorage.getItem(claveOperador) ?? '' } catch { return '' } })
  const yo = responsables.includes(yoElegido) ? yoElegido : responsables[0] ?? ''
  function elegirYo(nombre: string) {
    setYo(nombre)
    try { localStorage.setItem(claveOperador, nombre) } catch { /* la elección sigue en esta pestaña */ }
    const mias = datos.estado === 'lista' ? datos.leads.filter(l => l.responsable === nombre && abiertoCml(l)) : []
    ponerUrl({ cml_f: null, cml_id: seleccion && mias.some(l => l.id === seleccion) ? seleccion : mias[0]?.id ?? null })
  }

  const [detalle, setDetalle] = useState<{ id: string; lead?: LeadCml; error?: boolean } | null>(null)
  const [recargaFicha, setRecargaFicha] = useState(0)
  useEffect(() => {
    if (!seleccion) return
    let vigente = true
    void cargarFicha(seleccion).then(lead => { if (vigente) setDetalle({ id: seleccion, lead }) }, () => { if (vigente) setDetalle({ id: seleccion, error: true }) })
    return () => { vigente = false }
  }, [seleccion, cargarFicha, recargaFicha])
  // Refresco solo (cada 60 s y al volver a la pestaña): Lucho y Juan trabajan a la vez y así no se ven datos viejos.
  useEffect(() => {
    const refrescar = () => { if (document.visibilityState === 'visible') { void recargar(); setRecargaFicha(n => n + 1) } }
    const t = window.setInterval(refrescar, 60_000)
    document.addEventListener('visibilitychange', refrescar)
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', refrescar) }
  }, [recargar])

  const [toast, setToast] = useState<{ texto: string; deshacer?: () => Promise<void> } | null>(null)
  const pendiente = useRef<{ clave: string; id: string } | null>(null)
  const enviar: Envio = useCallback(async (cuerpo, clave) => {
    // El mismo idActividad para el mismo intento: si la red falla y se reintenta, el puente no lo duplica.
    if (pendiente.current?.clave !== clave) pendiente.current = { clave, id: `ACT-${crypto.randomUUID()}` }
    try {
      const res = await fetch('/api/admin/cml', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...cuerpo, idActividad: pendiente.current.id }) })
      const r = await res.json().catch(() => ({}))
      if (!res.ok || r.ok !== true) {
        if (res.status !== 503) pendiente.current = null
        return { ok: false, error: r.error ?? 'No se pudo guardar.' }
      }
      pendiente.current = null
      if (r.data?.lead) setDetalle({ id: r.data.lead.id, lead: r.data.lead })
      void recargar()
      return { ok: true, data: r.data }
    } catch { return { ok: false, error: 'No se pudo confirmar. Vuelve a intentarlo: si ya se guardó, no se duplica.' } }
  }, [recargar])

  if (datos.estado !== 'lista') {
    return <section className="space-y-4 text-slate-900"><Encabezado titulo="CML · Familias" />
      <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">{datos.estado === 'cargando' ? 'Cargando familias…' : datos.estado === 'sin_configurar' ? 'La conexión con el Centro de Mando no está configurada.' : 'No se pudo leer el Centro de Mando. Vuelve a intentarlo en un momento.'}</div>
    </section>
  }

  const filas = datos.leads.map(l => (detalle?.id === l.id && detalle.lead ? detalle.lead : l))
  const abiertas = filas.filter(abiertoCml)
  const mias = abiertas.filter(l => l.responsable === yo)
  const nuevos = abiertas.filter(l => sinResponsable(l, ahora, hoy) === 'nuevo')
  const vencidos = abiertas.filter(l => sinResponsable(l, ahora, hoy) === 'vencido')
  const deHoy = ordenarMisFamilias(mias.filter(l => momentoCita(l, hoy, zona) === 'hoy'), hoy, zona)
  const atrasadas = ordenarMisFamilias(mias.filter(l => momentoCita(l, hoy, zona) === 'atrasada'), hoy, zona)
  const listas: Record<Filtro, LeadCml[]> = { '': ordenarMisFamilias(mias, hoy, zona), nuevos, vencidos, hoy: deHoy, atrasadas }
  const lista = listas[filtro]
  const ponerFiltro = (f: Filtro) => { const nuevo = filtro === f ? '' : f; ponerUrl({ cml_f: nuevo || null, cml_id: nuevo ? listas[nuevo][0]?.id ?? seleccion : seleccion }) }
  const lead = seleccion ? (detalle?.id === seleccion && detalle.lead ? detalle.lead : filas.find(l => l.id === seleccion)) : undefined
  const primera = deHoy[0] ? citaParaOperador(deHoy[0], zona) : null

  return <section className="space-y-4 text-slate-900">
    {!datos.eventos && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">El puente del Centro de Mando todavía no está actualizado a la versión 3: puedes mirar, pero no guardar cambios desde esta pantalla.</p>}
    {toast && <div role="status" className="flex items-center gap-3 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white">
      <span className="flex-1">{toast.texto}</span>
      {toast.deshacer && <button type="button" className={`font-bold text-teal-200 ${foco}`} onClick={async () => { const d = toast.deshacer!; setToast(null); await d() }}>Deshacer</button>}
      <button type="button" aria-label="Cerrar aviso" onClick={() => setToast(null)} className={foco}><X size={16} aria-hidden /></button>
    </div>}
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(19rem,24rem)_minmax(0,1fr)]">
      <div className={`${lead ? 'hidden lg:block' : ''} space-y-3`}>
        <header className="flex flex-wrap items-start justify-between gap-2">
          <Encabezado titulo="CML · Familias" pista={`Horas en tu zona: ${etiquetaZona(zona)}`} />
          <div className="flex items-center gap-1.5 text-xs text-slate-500" role="group" aria-label="Quién eres">Soy
            {responsables.map(n => <button key={n} type="button" aria-pressed={yo === n} onClick={() => elegirYo(n)} className={`min-h-8 rounded-full px-3 text-xs ${foco} ${yo === n ? 'bg-slate-900 font-semibold text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>{n}</button>)}
            <button type="button" aria-label="Actualizar" title="Actualizar" onClick={() => { void recargar(); setRecargaFicha(n => n + 1) }} className={`ml-1 rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 ${foco}`}><RefreshCw size={14} aria-hidden /></button>
          </div>
        </header>
        <div className="grid grid-cols-2 gap-2.5">
          {([['nuevos', 'Nuevos', nuevos.length, false], ['vencidos', 'Vencidos', vencidos.length, true]] as const).map(([f, texto, n, rojo]) =>
            <button key={f} type="button" aria-pressed={filtro === f} onClick={() => ponerFiltro(f)} className={`rounded-2xl px-2 py-3 text-center ${foco} ${filtro === f ? 'border-2 border-teal-800 bg-teal-50' : 'border border-slate-200 bg-white'}`}>
              <span className="block text-sm text-slate-700">{texto}</span>
              <span className={`block text-3xl font-bold tabular-nums ${rojo && n > 0 ? 'text-rose-700' : ''}`}>{n}</span>
            </button>)}
        </div>
        <button type="button" aria-pressed={filtro === 'hoy'} onClick={() => ponerFiltro('hoy')} className={`flex w-full items-center gap-3 rounded-2xl bg-teal-900 px-4 py-3 text-left text-white ${foco} ${filtro === 'hoy' ? 'ring-2 ring-teal-900 ring-offset-2' : ''}`}>
          <Bell size={20} aria-hidden />
          <span className="flex-1"><span className="block font-bold">Hoy te toca contactar a {deHoy.length} {deHoy.length === 1 ? 'familia' : 'familias'}</span>
            <span className="block text-xs opacity-90">{filtro === 'hoy' ? 'Filtro activo · toca para quitarlo' : primera ? `Primera: ${hora12(primera.hora || '00:00')} · ${deHoy[0].nombre}` : 'Nada agendado para hoy'}</span></span>
          <ChevronRight size={20} aria-hidden />
        </button>
        {atrasadas.length > 0 && <button type="button" aria-pressed={filtro === 'atrasadas'} onClick={() => ponerFiltro('atrasadas')} className={`inline-flex min-h-8 items-center gap-1.5 rounded-full bg-rose-50 px-3 text-sm text-rose-900 ${foco} ${filtro === 'atrasadas' ? 'border-2 border-rose-700' : 'border border-rose-200'}`}>
          <AlertCircle size={14} aria-hidden /><span className="font-semibold">{atrasadas.length} {atrasadas.length === 1 ? 'familia atrasada' : 'familias atrasadas'}</span><span className="opacity-80">· {filtro === 'atrasadas' ? 'quitar filtro' : 'ver'}</span>
        </button>}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-500"><span>{titulos[filtro]}</span>
            {filtro && <button type="button" onClick={() => ponerUrl({ cml_f: null })} className={`font-semibold text-teal-800 underline ${foco}`}>✕ Quitar filtro</button>}</div>
          {lista.length === 0 ? <p className="p-4 text-sm text-slate-500">{filtro ? 'No hay familias en este filtro.' : yo ? `${yo} no tiene familias asignadas.` : 'Elige quién eres.'}</p> : <ul className="divide-y divide-slate-100">
            {lista.map(l => <li key={l.id}><FilaFamilia lead={l} hoy={hoy} zona={zona} ahora={ahora} activa={l.id === seleccion} abrir={() => ponerUrl({ cml_id: l.id })} /></li>)}
          </ul>}
        </div>
      </div>
      {lead ? <Ficha key={lead.id} lead={lead} yo={yo} responsables={responsables} zona={zona} ahora={ahora} hoy={hoy} soloLectura={!datos.eventos}
        cargando={!(detalle?.id === lead.id && detalle.lead)} enviar={enviar} cerrar={() => ponerUrl({ cml_id: null })}
        avisar={setToast} alCerrarLead={() => ponerUrl({ cml_id: (lista.find(l => l.id !== lead.id) ?? mias.find(l => l.id !== lead.id))?.id ?? null })} />
        : <div className="hidden min-h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 lg:flex">{seleccion && detalle?.id === seleccion && detalle.error ? 'No se pudo abrir la ficha. Actualiza e inténtalo de nuevo.' : 'Elige una familia de la lista.'}</div>}
    </div>
  </section>
}

function FilaFamilia({ lead, hoy, zona, ahora, activa, abrir }: { lead: LeadCml; hoy: string; zona: string; ahora: number; activa: boolean; abrir: () => void }) {
  const sinResp = sinResponsable(lead, ahora, hoy)
  const cita = citaParaOperador(lead, zona)
  const momento = momentoCita(lead, hoy, zona)
  let texto = 'Por contactar', sub = '', color = 'text-slate-500'
  if (sinResp) {
    const dias = lead.ingreso ? Math.max(0, Math.round((Date.parse(hoy) - Date.parse(lead.ingreso)) / 86_400_000)) : 0
    texto = sinResp === 'nuevo' ? 'Nuevo' : `Sin asignar ${dias} d`; color = sinResp === 'vencido' ? 'text-rose-700' : 'text-slate-500'
  } else if (cita && momento === 'atrasada') { texto = 'Atrasado'; color = 'text-rose-700' }
  else if (cita) {
    const accion = cita.tipo === 'Escribir' ? 'Escribir' : cita.tipo === 'Llamar' ? 'Llamar' : ''
    texto = momento === 'hoy' ? `${accion || 'Hoy'} ${cita.hora ? hora12(cita.hora) : ''}`.trim() : `${diaCorto(cita.dia, hoy)}${cita.hora ? ` ${hora12(cita.hora)}` : ''}`
    if (cita.horaFamilia && cita.hora) sub = `${hora12(cita.horaFamilia)} para ellos`
    color = momento === 'hoy' ? 'text-teal-800' : 'text-slate-500'
  }
  return <button type="button" aria-current={activa ? 'true' : undefined} onClick={abrir} className={`flex w-full items-center gap-3 px-4 py-3 text-left ${foco} ${activa ? 'bg-teal-50' : 'hover:bg-slate-50'}`}>
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{lead.nombre || lead.id}</span><span className="block text-xs text-slate-500">{lead.responsable || 'Sin responsable'} · {lead.estado || 'Nuevo'}</span></span>
    <span className="flex flex-none flex-col items-end"><span className={`text-xs font-semibold ${color}`}>{texto}</span>{sub && <span className="text-[11px] text-slate-500">{sub}</span>}</span>
  </button>
}

type FichaProps = {
  lead: LeadCml; yo: string; responsables: string[]; zona: string; ahora: number; hoy: string; soloLectura: boolean; cargando: boolean
  enviar: Envio; cerrar: () => void; avisar: (t: { texto: string; deshacer?: () => Promise<void> } | null) => void; alCerrarLead: () => void
}

function Ficha({ lead, yo, responsables, zona, ahora, hoy, soloLectura, cargando, enviar, cerrar, avisar, alCerrarLead }: FichaProps) {
  const fam = zonaFamilia(lead)
  const cita = citaParaOperador(lead, zona)
  const momento = momentoCita(lead, hoy, zona)
  const faltaResp = !lead.responsable
  const bloqueado = faltaResp || soloLectura || !yo
  const [error, setError] = useState('')
  const [ocupado, setOcupado] = useState(false)
  async function accion(cuerpo: Record<string, unknown>, clave: string) {
    setOcupado(true); setError('')
    const r = await enviar({ id: lead.id, ...cuerpo }, `${lead.id}:${clave}`)
    setOcupado(false)
    if (!r.ok) setError(r.error)
    return r
  }

  // Responsable
  const [cambiandoZona, setCambiandoZona] = useState(false)
  async function asignar(n: string) {
    if (n === lead.responsable) return
    await accion({ operacion: 'evento', evento: { tipo: 'asignacion', operador: yo || n, responsable: n, esperado: lead.responsable } }, `asig:${n}`)
  }

  // Registrar contacto + observación (un solo botón, un solo evento)
  const [canal, setCanal] = useState<'' | 'Llamada' | 'WhatsApp'>('')
  const [respondio, setRespondio] = useState<'' | 'si' | 'no'>('')
  const [nota, setNota] = useState('')
  const [forzarRegistro, setForzarRegistro] = useState(false)
  const mostrarRegistro = faltaResp || !cita || momento !== 'proxima' || forzarRegistro
  async function guardar() {
    const texto = nota.trim()
    if (canal && !respondio) { setError('Indica si respondió.'); return }
    if (!canal && !texto) { setError('Elige el contacto o escribe una observación.'); return }
    const evento = canal ? { tipo: 'contacto', operador: yo, canal, respondio: respondio === 'si', ...(texto ? { nota: texto } : {}) } : { tipo: 'nota', operador: yo, nota: texto }
    const r = await accion({ operacion: 'evento', evento }, `reg:${JSON.stringify(evento)}`)
    if (r.ok) { setCanal(''); setRespondio(''); setNota(''); setForzarRegistro(false) }
  }

  // Próximo contacto (en la hora de la familia)
  const [tipo, setTipo] = useState<'Llamar' | 'Escribir'>('Llamar')
  const [dia, setDia] = useState('')
  const [hora, setHora] = useState('10:00')
  const [calAbierto, setCalAbierto] = useState(false)
  async function agendar() {
    if (!dia) { setCalAbierto(true); setError('Elige el día en el calendario.'); return }
    const ms = instanteDesdeLocal(dia, hora, fam.zona)
    if (ms < ahora) { setError('Esa hora ya pasó para la familia. Elige otra.'); return }
    const agenda = { tipo, instanteUtc: new Date(ms).toISOString(), zona: fam.zona }
    const r = await accion({ operacion: 'evento', evento: { tipo: 'agenda', operador: yo, agenda } }, `ag:${JSON.stringify(agenda)}`)
    if (r.ok) { setDia(''); setCalAbierto(false) }
  }

  // Cierre
  const [cierre, setCierre] = useState<'' | 'cliente' | 'descartar'>('')
  const [pagoOk, setPagoOk] = useState(false)
  const [invitar, setInvitar] = useState(true)
  const [correoEditado, setCorreo] = useState<string | null>(null)
  const correo = correoEditado ?? lead.email ?? ''
  async function contrato() {
    const r = await accion({ operacion: 'contrato', evento: { operador: yo, confirmarPago: true }, invitar, email: correo }, `cli:${invitar}:${correo}`)
    if (!r.ok) return
    const inv = r.data.invitacion
    avisar({ texto: inv === 'enviada' ? `${lead.nombre} pasó a Clientes y recibió la invitación al portal.` : inv === 'ya_registrada' ? `${lead.nombre} pasó a Clientes. Ya tenía cuenta en el portal: no se envió otra invitación.` : inv === 'fallo' ? `${lead.nombre} pasó a Clientes, pero la invitación no salió: ${r.data.avisoInvitacion ?? 'inténtalo desde Más › Invitar'}.` : `${lead.nombre} pasó a Clientes.` })
    alCerrarLead()
  }
  async function descartar() {
    const anterior = lead.estado === 'Nuevo' || lead.estado === 'Contactado' || lead.estado === 'Interesado' ? lead.estado : 'Interesado'
    const r = await accion({ operacion: 'evento', evento: { tipo: 'cierre', operador: yo, resultado: 'Perdido', motivo: 'No le interesa' } }, 'desc')
    if (!r.ok) return
    const id = lead.id, nombre = lead.nombre
    avisar({ texto: `Descartado: ${nombre} · no le interesa.`, deshacer: async () => {
      const d = await enviar({ id, operacion: 'evento', evento: { tipo: 'reapertura', operador: yo, estado: anterior } }, `${id}:reabrir`)
      avisar(d.ok ? { texto: `${nombre} volvió a tu lista.` } : { texto: d.error })
    } })
    alCerrarLead()
  }

  const ahoraFam = partesEnZona(ahora, fam.zona)
  return <article className="space-y-3" aria-label={`Ficha de ${lead.nombre || lead.id}`}>
    <button type="button" onClick={cerrar} className={`inline-flex items-center gap-1 text-sm font-semibold text-teal-800 lg:hidden ${foco}`}><ChevronLeft size={16} aria-hidden /> Volver a la lista</button>
    <div className={`${tarjeta} flex flex-wrap items-start justify-between gap-3`}>
      <div className="min-w-0 space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-2"><h2 className="text-2xl font-bold tracking-tight">{lead.nombre || 'Familia'}</h2>
          {lead.ubicacion && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">Familiar en {lead.ubicacion}</span>}</div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {lead.telefono && <a className={`inline-flex items-center gap-1.5 text-teal-800 ${foco}`} href={`tel:${lead.telefono.replace(/[^\d+]/g, '')}`}><Phone size={14} aria-hidden />{lead.telefono}</a>}
          {lead.email && <a className={`inline-flex items-center gap-1.5 text-teal-800 ${foco}`} href={`mailto:${lead.email}`}><Mail size={14} aria-hidden />{lead.email}</a>}
        </div>
        <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-700"><Clock size={14} aria-hidden />
          {esZonaEeuu(fam.zona) && !soloLectura && lead.responsable
            ? <button type="button" aria-expanded={cambiandoZona} title="Cambiar zona" onClick={() => setCambiandoZona(!cambiandoZona)} className={foco}>{etiquetaZona(fam.zona)}</button>
            : <span>{etiquetaZona(fam.zona)}</span>}
          <span className="text-slate-500">· allí son las {hora12(ahoraFam.hora)}</span>
          {fam.revisar && <span className="text-amber-800">· revisa la zona</span>}
        </p>
        {cambiandoZona && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Zona horaria de la familia">
          {ZONAS_EEUU.map(z => <button key={z.zona} type="button" aria-pressed={fam.zona === z.zona} disabled={ocupado}
            onClick={async () => { const r = await accion({ operacion: 'evento', evento: { tipo: 'zona', operador: yo, zonaManual: z.zona } }, `zona:${z.zona}`); if (r.ok) setCambiandoZona(false) }}
            className={chip(fam.zona === z.zona)}>{z.nombre}</button>)}
        </div>}
      </div>
      {lead.whatsapp && <a href={lead.whatsapp} target="_blank" rel="noopener noreferrer" className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-900 px-4 text-sm font-semibold text-white ${foco}`}><MessageCircle size={16} aria-hidden /> WhatsApp</a>}
    </div>

    {cargando && <p className="text-xs text-slate-500" role="status">Cargando la ficha completa…</p>}
    {error && <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">{error}</p>}

    {faltaResp && <div className="space-y-2.5 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
      <p className={etiqueta}>Responsable</p>
      <p className="font-semibold">¿Quién se encarga de esta familia?</p>
      <p className="text-sm text-amber-900">Hasta asignarla no se pueden registrar contactos ni agendar.</p>
      <div className="flex gap-2">{responsables.map(n => <button key={n} type="button" disabled={ocupado || soloLectura} onClick={() => asignar(n)} className={`min-h-12 rounded-xl border border-slate-300 bg-white px-5 font-semibold ${foco}`}>{n}</button>)}</div>
    </div>}

    <div className={`space-y-3 ${faltaResp ? 'opacity-50' : ''}`}>
      {mostrarRegistro ? <div className={`${tarjeta} space-y-3`}>
        <p className={etiqueta}>{momento === 'atrasada' && cita ? `¿Lo contactaste? Estaba para el ${diaCorto(cita.dia, hoy)}${cita.hora ? ` ${hora12(cita.hora)}` : ''}` : momento === 'hoy' && cita ? `¿Ya lo contactaste? Tocaba hoy${cita.hora ? ` ${hora12(cita.hora)}` : ''}` : 'Registrar contacto'}</p>
        <div className="grid grid-cols-2 gap-2">
          {([['Llamada', 'Hice una llamada', Phone, 'bg-blue-50 text-blue-700 border-blue-50', 'bg-blue-700 text-white border-blue-700'], ['WhatsApp', 'Envié un mensaje', MessageCircle, 'bg-green-50 text-green-700 border-green-50', 'bg-green-700 text-white border-green-700']] as const).map(([v, texto, Icono, apagado, encendido]) =>
            <button key={v} type="button" disabled={bloqueado} aria-pressed={canal === v} aria-label={texto} title={texto} onClick={() => { setCanal(canal === v ? '' : v); setRespondio('') }}
              className={`flex min-h-20 items-center justify-center rounded-2xl border-2 ${foco} ${canal === v ? encendido : apagado}`}><Icono size={36} strokeWidth={1.8} aria-hidden /></button>)}
        </div>
        {canal && <div className="flex flex-wrap items-center gap-2" role="group" aria-label="¿Respondió?"><span className="text-sm">¿Respondió?</span>
          {(['si', 'no'] as const).map(v => <button key={v} type="button" aria-pressed={respondio === v} onClick={() => setRespondio(v)} className={chip(respondio === v)}>{v === 'si' ? 'Sí' : 'No'}</button>)}
        </div>}
      </div> : <button type="button" disabled={bloqueado} onClick={() => setForzarRegistro(true)} className={`min-h-9 rounded-full border border-dashed border-slate-300 px-3 text-sm font-semibold text-slate-700 ${foco}`}>+ Registrar un contacto fuera de agenda</button>}

      <div className={`${tarjeta} space-y-2.5`}>
        <label htmlFor={`obs-${lead.id}`} className={etiqueta}>Observaciones</label>
        <textarea id={`obs-${lead.id}`} value={nota} onChange={e => setNota(e.target.value)} disabled={bloqueado} maxLength={400} rows={3}
          placeholder="Lo que hay que saber de esta familia: qué necesita, horarios, quién decide…" className="w-full resize-y rounded-lg border border-slate-300 p-2.5 text-sm focus:border-teal-700 focus:outline-2 focus:outline-teal-700" />
        <div className="flex justify-end"><button type="button" disabled={bloqueado || ocupado} onClick={guardar} className={`min-h-11 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white disabled:opacity-50 ${foco}`}>
          {ocupado ? 'Guardando…' : canal && nota.trim() ? 'Guardar contacto y observación' : canal ? 'Guardar contacto' : 'Guardar observación'}</button></div>
      </div>

      <div className={`${tarjeta} space-y-2.5`}>
        <p className={etiqueta}>Próximo contacto</p>
        <div className="flex gap-2">{(['Llamar', 'Escribir'] as const).map(v => <button key={v} type="button" disabled={bloqueado} aria-pressed={tipo === v} onClick={() => setTipo(v)} className={chip(tipo === v)}>{v}</button>)}</div>
        <div className="relative flex flex-wrap items-center gap-2">
          <button type="button" disabled={bloqueado} aria-haspopup="dialog" aria-expanded={calAbierto} onClick={() => setCalAbierto(!calAbierto)} className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold ${foco} ${dia ? 'border-2 border-teal-800 bg-teal-50 text-teal-900' : 'border border-slate-300 bg-white text-slate-700'}`}>
            <CalendarDays size={18} aria-hidden />{dia ? `${diaLargo(dia)} · ${hora12(hora)} en ${etiquetaZona(fam.zona)}` : 'Fecha y hora'}</button>
          <button type="button" disabled={bloqueado || ocupado} onClick={agendar} className={`ml-auto min-h-11 rounded-xl bg-teal-900 px-5 text-sm font-bold text-white disabled:opacity-50 ${foco}`}>Agendar</button>
          {calAbierto && <Calendario zonaFam={fam.zona} zonaYo={zona} ahora={ahora} dia={dia} hora={hora} elegirDia={setDia} elegirHora={setHora} cerrar={() => setCalAbierto(false)} />}
        </div>
      </div>

      <Historial lead={lead} zona={zona} hoy={hoy} />

      {!soloLectura && !faltaResp && <div className={`${tarjeta} space-y-2.5`}>
        <p className={etiqueta}>Cerrar este lead</p>
        {!cierre && <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setCierre('cliente')} className={`min-h-11 rounded-xl border-2 border-teal-800 bg-teal-50 px-4 text-sm font-bold text-teal-900 ${foco}`}>Contrató un servicio → Familias</button>
          <button type="button" onClick={() => setCierre('descartar')} className={`min-h-11 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-rose-800 ${foco}`}>Descartar · no le interesa</button>
        </div>}
        {cierre === 'cliente' && <div className="space-y-2.5 rounded-xl bg-teal-50 p-3">
          <p className="text-sm font-semibold">¿Pasar a {lead.nombre} a Personas › Clientes?</p>
          <p className="text-sm text-slate-700">Sale del CML. El historial queda en el Centro de Mando.</p>
          <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={pagoOk} onChange={e => setPagoOk(e.target.checked)} className="h-4 w-4 accent-teal-800" /> Confirmo que pagó el primer servicio</label>
          <label className="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" checked={invitar} onChange={e => setInvitar(e.target.checked)} className="h-4 w-4 accent-teal-800" /> Enviarle la invitación al portal</label>
          {invitar && <label className="block text-sm">Correo para la invitación<input type="email" value={correo} onChange={e => setCorreo(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" /></label>}
          {invitar && <p className="text-xs text-slate-600">La invitación sale al confirmar y no se puede deshacer.</p>}
          <div className="flex gap-2"><button type="button" disabled={!pagoOk || ocupado || (invitar && !correo.trim())} onClick={contrato} className={`min-h-10 rounded-xl bg-teal-900 px-4 text-sm font-bold text-white disabled:opacity-40 ${foco}`}>{ocupado ? 'Guardando…' : 'Pasar a Clientes'}</button>
            <button type="button" onClick={() => { setCierre(''); setPagoOk(false) }} className={`min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm ${foco}`}>Cancelar</button></div>
        </div>}
        {cierre === 'descartar' && <div className="space-y-2.5 rounded-xl bg-rose-50 p-3">
          <p className="text-sm font-semibold">¿Descartar a {lead.nombre}?</p>
          <p className="text-sm text-slate-700">Sale de tu lista y deja de generar alertas. Queda guardado como «No le interesa».</p>
          <div className="flex gap-2"><button type="button" disabled={ocupado} onClick={descartar} className={`min-h-10 rounded-xl bg-rose-700 px-4 text-sm font-bold text-white ${foco}`}>Descartar</button>
            <button type="button" onClick={() => setCierre('')} className={`min-h-10 rounded-xl border border-slate-300 bg-white px-4 text-sm ${foco}`}>Cancelar</button></div>
        </div>}
      </div>}
    </div>
  </article>
}

function chip(on: boolean) {
  return `min-h-10 rounded-xl px-3.5 text-sm ${foco} ${on ? 'border-2 border-teal-800 bg-teal-50 font-bold text-teal-900' : 'border border-slate-300 bg-white text-slate-700'}`
}

const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre']

function Calendario({ zonaFam, zonaYo, ahora, dia, hora, elegirDia, elegirHora, cerrar }: { zonaFam: string; zonaYo: string; ahora: number; dia: string; hora: string; elegirDia: (d: string) => void; elegirHora: (h: string) => void; cerrar: () => void }) {
  const hoyFam = partesEnZona(ahora, zonaFam).dia
  const [mes, setMes] = useState(() => (dia || hoyFam).slice(0, 7))
  const [y, m] = mes.split('-').map(Number)
  const primero = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const celdas = useMemo(() => [...Array(primero).fill(''), ...Array.from({ length: total }, (_, i) => `${mes}-${String(i + 1).padStart(2, '0')}`)], [primero, total, mes])
  const mover = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMes(d.toISOString().slice(0, 7)) }
  const tuHora = dia ? partesEnZona(instanteDesdeLocal(dia, hora, zonaFam), zonaYo) : null
  const mala = dia ? fueraDeHorario(hora) : false
  return <div role="dialog" aria-label={`Fecha y hora de la familia · ${etiquetaZona(zonaFam)}`} className="absolute left-0 top-12 z-20 w-80 space-y-2.5 rounded-2xl border border-slate-300 bg-white p-3 shadow-xl">
    <p className="text-xs font-bold text-teal-900">Fecha y hora de la familia · {etiquetaZona(zonaFam)}</p>
    <div className="flex items-center justify-between">
      <button type="button" aria-label="Mes anterior" disabled={mes <= hoyFam.slice(0, 7)} onClick={() => mover(-1)} className={`h-9 w-9 rounded-lg border border-slate-200 disabled:opacity-30 ${foco}`}><ChevronLeft size={16} className="mx-auto" aria-hidden /></button>
      <span className="text-sm font-bold">{NOMBRES_MES[m - 1]} {y}</span>
      <button type="button" aria-label="Mes siguiente" onClick={() => mover(1)} className={`h-9 w-9 rounded-lg border border-slate-200 ${foco}`}><ChevronRight size={16} className="mx-auto" aria-hidden /></button>
    </div>
    <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-semibold text-slate-500" aria-hidden>{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i}>{d}</span>)}</div>
    <div className="grid grid-cols-7 gap-0.5">
      {celdas.map((c, i) => c ? <button key={c} type="button" disabled={c < hoyFam} aria-pressed={dia === c} aria-label={diaLargo(c)} onClick={() => elegirDia(c)}
        className={`h-9 rounded-lg text-sm ${foco} ${dia === c ? 'bg-teal-900 font-bold text-white' : c === hoyFam ? 'border-2 border-teal-800 font-bold text-teal-900' : c < hoyFam ? 'text-slate-300' : 'hover:bg-slate-100'}`}>{Number(c.slice(8))}</button>
        : <span key={`v${i}`} />)}
    </div>
    <div className="space-y-2 border-t border-slate-100 pt-2.5">
      <label className="flex items-center gap-2 text-sm">Hora en {etiquetaZona(zonaFam)}<input type="time" value={hora} onChange={e => elegirHora(e.target.value || '10:00')} className="min-h-9 rounded-lg border border-slate-300 px-2" /></label>
      {tuHora && <p className={`rounded-lg px-2.5 py-2 text-xs ${mala ? 'border border-amber-300 bg-amber-50 text-amber-950' : 'bg-teal-50 text-teal-900'}`}>
        {mala && 'Para ellos es fuera de horario (antes de 8 a. m. o desde las 9 p. m.). '}Te toca: {diaLargo(tuHora.dia)} · {hora12(tuHora.hora)} (tu hora)</p>}
    </div>
    <button type="button" onClick={cerrar} className={`min-h-10 w-full rounded-xl bg-slate-900 text-sm font-bold text-white ${foco}`}>Listo</button>
  </div>
}

function textoEvento(c: ContactoCml): string {
  const quien = c.operador ? ` (${c.operador})` : ''
  switch (c.canal) {
    case 'Llamada': case 'WhatsApp': case 'Email': case 'Otro':
      return `${c.canal === 'Llamada' ? 'Llamada' : c.canal === 'WhatsApp' ? 'Mensaje' : c.canal} · ${c.resultado === 'Respondió' ? 'respondió' : c.resultado === 'Sin respuesta' ? 'no respondió' : c.resultado.toLowerCase()}${quien}`
    case 'Nota': return `Observación${quien}`
    case 'Agenda': {
      const [iso, zona] = c.nota.split(' · ')
      const ms = Date.parse(iso)
      if (!Number.isFinite(ms) || !zona) return `Agendó: ${c.resultado.toLowerCase()}${quien}`
      const f = partesEnZona(ms, zona)
      return `Agendó: ${c.resultado === 'Escribir' ? 'escribir' : 'llamar'} ${diaLargo(f.dia).toLowerCase()} · ${hora12(f.hora)} en ${etiquetaZona(zona)}${quien}`
    }
    case 'Asignación': return c.nota.startsWith('Antes: ') ? `Pasó de ${c.nota.slice(7)} a ${c.resultado}` : `Asignado a ${c.resultado}`
    case 'Zona': return `Zona horaria: ${c.resultado === 'automática' ? 'automática' : etiquetaZona(c.resultado)}${quien}`
    case 'Cierre': return c.resultado === 'Cliente' ? `Contrató un servicio${quien}` : c.resultado === 'Perdido' ? `Descartado · ${c.nota.toLowerCase() || 'no le interesa'}${quien}` : `Reabierto${quien}`
    default: return `${c.canal}${quien}`
  }
}

function Historial({ lead, zona, hoy }: { lead: LeadCml; zona: string; hoy: string }) {
  const [abierta, setAbierta] = useState<string | null>(null)
  type Fila = { id: string; orden: string; cuando: string; texto: string; nota?: string; autor?: string }
  const filas: Fila[] = (lead.historial ?? []).map(c => {
    const p = partesEnZona(Date.parse(c.fecha), zona)
    const conNota = (c.canal === 'Nota' || c.canal === 'Llamada' || c.canal === 'WhatsApp' || c.canal === 'Email' || c.canal === 'Otro') && c.nota
    return { id: c.id, orden: c.fecha, cuando: `${diaCorto(p.dia, hoy)} ${hora12(p.hora)}`, texto: textoEvento(c), ...(conNota ? { nota: c.nota, autor: c.operador } : {}) }
  })
  // Lo anotado en la hoja antes de la bitácora: se conserva como nubes al final (lo más antiguo).
  const antes = [lead.observacionesHoja, lead.accion && lead.accion !== 'Llamar' && lead.accion !== 'Escribir' ? `Próxima acción anotada: ${lead.accion}` : ''].filter(Boolean).join(' · ')
  if (antes) filas.push({ id: 'hoja', orden: '0', cuando: lead.ingreso ? diaCorto(lead.ingreso, hoy) : '—', texto: 'Notas de antes del CML', nota: antes, autor: 'Hoja del Centro de Mando' })
  if (lead.ingreso) filas.push({ id: 'ingreso', orden: '00', cuando: diaCorto(lead.ingreso, hoy), texto: 'Lead recibido' })
  filas.sort((a, b) => b.orden.localeCompare(a.orden))
  return <div className={`${tarjeta} space-y-1`}>
    <p className={etiqueta}>Historial</p>
    {filas.length === 0 ? <p className="text-sm text-slate-500">Sin acciones todavía.</p> : <ol>
      {filas.map(f => <li key={f.id} className="py-1.5">
        <div className="flex items-center gap-2 text-sm"><span className="w-28 flex-none text-slate-500">{f.cuando}</span><span className="flex-1">{f.texto}</span>
          {f.nota && <button type="button" aria-expanded={abierta === f.id} aria-label="Ver observación" title="Ver observación" onClick={() => setAbierta(abierta === f.id ? null : f.id)}
            className={`flex h-8 w-8 flex-none items-center justify-center rounded-lg ${foco} ${abierta === f.id ? 'bg-amber-500 text-white' : 'border border-amber-200 bg-amber-50 text-amber-800'}`}><MessageSquareText size={16} aria-hidden /></button>}
        </div>
        {f.nota && abierta === f.id && <div className="relative ml-0 mt-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm sm:ml-[7.5rem]">
          <span aria-hidden className="absolute -top-1.5 right-3 h-3 w-3 rotate-45 border-l border-t border-amber-200 bg-amber-50" />
          {f.nota}<p className="mt-1 text-xs text-slate-500">— {f.autor}</p>
        </div>}
      </li>)}
    </ol>}
  </div>
}

