'use client'

import { useCallback, useEffect, useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import Aviso from '@/components/ui/base/Aviso'
import { TituloBloque } from '@/components/panel/ui'
import {
  MENSAJE_MAX, NOTA_MAX, NOMBRE_RED, REDES, etiquetaMotivo, motivosDe, nombreParte, resumenRevision, tipoParte,
  type ParteVerificacion, type Revision,
} from '@/lib/revision-parte'

type Datos = {
  cedula: string; cedula_foto_url: string | null; antecedentes_url: string | null
  redes: { instagram?: string; facebook?: string; x?: string; otra?: string }
  referencias: { nombre: string; telefono: string; cargo: string }[]
  declaracion_version: string; declaracion_aceptada_en: string
  revision: Revision
}

const ENLACE = 'font-bold text-morado-profundo underline'
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-VE')

// Verificación de identidad del compita (solo administrador raíz). Cada parte se aprueba o se marca con problema por separado:
// la cédula puede estar bien y los antecedentes salir borrosos. Los enlaces a los documentos caducan a los 5 minutos y nunca se guardan.
export default function VerificacionCompita({ compitaId }: { compitaId: string }) {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [vacio, setVacio] = useState<string | null>(null)
  const [sinPlanilla, setSinPlanilla] = useState(false)
  const [envio, setEnvio] = useState<{ nombre: string; correo: boolean; vigencia: number } | null>(null)
  const [envios, setEnvios] = useState<{ fecha: string; por: string | null }[]>([])
  const [enlacePlanilla, setEnlacePlanilla] = useState<string | null>(null)
  const [cargando, setCargando] = useState(true)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [fallo, setFallo] = useState<string | null>(null)
  const [conProblema, setConProblema] = useState<ParteVerificacion | null>(null)
  const [motivo, setMotivo] = useState('borroso')
  const [nota, setNota] = useState('')
  const [enlace, setEnlace] = useState<{ doc: ParteVerificacion; url: string } | null>(null)
  const [pedido, setPedido] = useState<{ doc: 'cedula' | 'antecedentes'; nombre: string; mensaje: string; pie: string; correo: boolean; telegram: boolean } | null>(null)

  const cargarEnvios = useCallback(async () => {
    try {
      const r = await fetch(`/api/admin/enviar-planilla?compita_id=${encodeURIComponent(compitaId)}`)
      const j = await r.json().catch(() => null) as { data?: { envios?: { fecha: string; por: string | null }[] } } | null
      if (r.ok) setEnvios(j?.data?.envios ?? [])
    } catch { /* el historial es informativo */ }
  }, [compitaId])

  const cargar = useCallback(async () => {
    setCargando(true); setVacio(null)
    try {
      const r = await fetch(`/api/admin/verificacion-compita?id=${encodeURIComponent(compitaId)}`)
      const j = await r.json().catch(() => null) as { data?: Datos; error?: string } | null
      if (r.ok && j?.data) setDatos(j.data); else { setDatos(null); setSinPlanilla(r.status === 404); setVacio(j?.error ?? 'No se pudo abrir la verificación.'); if (r.status === 404) void cargarEnvios() }
    } finally { setCargando(false) }
  }, [compitaId])
  useEffect(() => { void cargar() }, [cargar])

  async function llamar(ruta: string, cuerpo: Record<string, unknown>, clave: string) {
    setOcupado(clave); setFallo(null); setAviso(null)
    try {
      const r = await fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ compita_id: compitaId, ...cuerpo }) })
      const j = await r.json().catch(() => null) as { data?: Record<string, unknown>; error?: string } | null
      if (!r.ok) { setFallo(j?.error ?? 'No se pudo guardar. Intenta de nuevo.'); return null }
      return j?.data ?? {}
    } catch { setFallo('No se pudo guardar. Revisa la conexión.'); return null } finally { setOcupado(null) }
  }

  async function abrirEnvio() {
    setOcupado('planilla:previa'); setFallo(null); setAviso(null)
    try {
      const r = await fetch(`/api/admin/enviar-planilla?compita_id=${encodeURIComponent(compitaId)}`)
      const j = await r.json().catch(() => null) as { data?: { nombre: string; correo: boolean; vigencia: number; envios?: { fecha: string; por: string | null }[] }; error?: string } | null
      if (!r.ok || !j?.data) { setFallo(j?.error ?? 'No se pudo preparar el envío.'); return }
      setEnvio(j.data); setEnvios(j.data.envios ?? [])
    } catch { setFallo('No se pudo preparar el envío. Revisa la conexión.') } finally { setOcupado(null) }
  }
  async function enviarPlanilla() {
    const r = await llamar('/api/admin/enviar-planilla', {}, 'planilla:enviar')
    if (!r) return
    setEnvio(null); setEnlacePlanilla(String(r.enlace ?? '')); void cargarEnvios()
    setAviso(r.correo ? 'Planilla enviada por correo. Le llega con sus datos ya cargados. También puedes copiar el enlace y mandárselo tú.' : 'No se pudo enviar por correo (no tiene correo o falló). Copia el enlace y mándaselo tú.')
  }

  async function marcar(parte: ParteVerificacion, estado: 'aprobado' | 'problema' | 'pendiente') {
    const r = await llamar('/api/admin/revisar-verificacion', { parte, estado, ...(estado === 'problema' ? { motivo, nota } : {}) }, `${parte}:${estado}`)
    if (!r) return
    setConProblema(null); setNota(''); setMotivo('borroso')
    await cargar()
  }

  // Paso 1: ver el mensaje que se enviaría (no envía nada). Paso 2: «Enviar este mensaje», con el texto tal como el equipo lo dejó.
  async function abrirPedido(doc: 'cedula' | 'antecedentes') {
    setOcupado(`${doc}:pedir`); setFallo(null); setAviso(null); setEnlace(null)
    try {
      const r = await fetch(`/api/admin/pedir-documento?compita_id=${encodeURIComponent(compitaId)}&documento=${doc}`)
      const j = await r.json().catch(() => null) as { data?: { nombre: string; mensaje: string; pie: string; correo: boolean; telegram: boolean }; error?: string } | null
      if (!r.ok || !j?.data) { setFallo(j?.error ?? 'No se pudo preparar el mensaje.'); return }
      setPedido({ doc, ...j.data })
    } catch { setFallo('No se pudo preparar el mensaje. Revisa la conexión.') } finally { setOcupado(null) }
  }

  async function enviarPedido() {
    if (!pedido) return
    const r = await llamar('/api/admin/pedir-documento', { documento: pedido.doc, mensaje: pedido.mensaje }, `${pedido.doc}:enviar`) as { enlace?: string; correo?: boolean; telegram?: boolean } | null
    if (!r?.enlace) return
    setEnlace({ doc: pedido.doc, url: r.enlace }); setPedido(null)
    const donde = [r.correo ? 'correo' : null, r.telegram ? 'Telegram' : null].filter(Boolean).join(' y ')
    setAviso(donde ? `Mensaje enviado por ${donde}. Cuando suba el documento te llega una tarea en la Bandeja. También puedes copiar el enlace y mandárselo tú.` : 'No se pudo enviar (no tiene correo ni Telegram). Copia el enlace y mándaselo tú.')
  }

  if (cargando && !datos) return <section className="space-y-2"><TituloBloque>Verificación de identidad</TituloBloque><p className="text-sm text-texto-sutil">Cargando...</p></section>
  if (!datos) return (
    <section className="space-y-2">
      <TituloBloque>Verificación de identidad</TituloBloque>
      <p className="text-sm text-texto-sutil">{vacio}</p>
      {fallo && <Aviso tamano="compacto" tono="peligro">{fallo}</Aviso>}
      {aviso && <Aviso tamano="compacto" tono="exito">{aviso}</Aviso>}
      {sinPlanilla && envios.length > 0 && (
        <div className="rounded-lg border border-borde bg-blanco p-2 text-xs text-texto-medio">
          <p className="font-bold text-morado-profundo">Planilla ya enviada {envios.length > 1 ? `${envios.length} veces` : 'una vez'}</p>
          <ul className="mt-1 space-y-0.5">
            {envios.map((e, i) => <li key={i}>{new Date(e.fecha).toLocaleString('es-VE', { dateStyle: 'medium', timeStyle: 'short' })} · {e.por ? `la envió ${e.por}` : 'envío automático al aprobarse en el CMC'}</li>)}
          </ul>
          <p className="mt-1">Si la vuelves a enviar, el enlace anterior deja de servir. Espera a que la complete antes de reenviarla.</p>
        </div>
      )}
      {sinPlanilla && !envio && (
        <Boton tamano="chico" variante="secundario" cargando={ocupado === 'planilla:previa'} onClick={abrirEnvio} info="Le manda la planilla de inscripción (datos, cédula, antecedentes, redes y referencias). Le llega con lo que ya tiene en su perfil cargado, así que solo completa lo que falta. Antes te muestra a quién va y te pide confirmar.">{envios.length > 0 ? 'Volver a enviar planilla' : 'Enviar planilla'}</Boton>
      )}
      {envio && (
        <div className="space-y-2 rounded-lg border-2 border-morado-medio bg-blanco p-3">
          <p className="text-sm font-bold text-morado-profundo">Enviar la planilla a {envio.nombre}</p>
          <p className="text-xs text-texto-medio">{envio.correo ? 'Saldrá por correo.' : 'No tiene correo: al confirmar solo se genera el enlace para que se lo mandes tú.'} El enlace es personal y vale {envio.vigencia} días. Si ya tenía uno sin usar, ese deja de servir. La planilla le llega con los datos de su perfil ya cargados.</p>
          <div className="flex flex-wrap gap-2">
            <Boton tamano="chico" variante="primario" cargando={ocupado === 'planilla:enviar'} onClick={enviarPlanilla} info="Crea el enlace y lo manda por correo ahora mismo.">Enviar planilla</Boton>
            <Boton tamano="chico" variante="secundario" onClick={() => setEnvio(null)} info="Cierra esto sin enviar nada.">Cancelar</Boton>
          </div>
        </div>
      )}
      {enlacePlanilla && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-texto-medio">
          <span className="min-w-0 [overflow-wrap:anywhere]">{enlacePlanilla}</span>
          <Boton tamano="chico" variante="secundario" onClick={() => navigator.clipboard?.writeText(enlacePlanilla)} info="Copia el enlace para mandárselo por otro canal, por ejemplo WhatsApp.">Copiar enlace</Boton>
        </p>
      )}
    </section>
  )

  const rev = datos.revision ?? {}
  const redes = REDES.filter((k) => datos.redes[k])
  // Una fila por pieza: los 2 documentos, cada red social y cada referencia. Se revisan POR SEPARADO.
  const filas: ParteVerificacion[] = ['cedula', 'antecedentes', ...redes.map((k) => `red_${k}` as const), ...datos.referencias.map((_, i) => `ref_${i + 1}` as const)]
  const abrirProblema = (parte: ParteVerificacion) => { setConProblema(parte); setMotivo(motivosDe(parte)[0].id); setNota('') }

  function contenido(parte: ParteVerificacion) {
    const t = tipoParte(parte)
    if (parte === 'cedula') return <>Cédula <b>{datos!.cedula}</b>{datos!.cedula_foto_url && <> · <a className={ENLACE} href={datos!.cedula_foto_url} target="_blank" rel="noopener noreferrer">Abrir foto</a></>}</>
    if (parte === 'antecedentes') return datos!.antecedentes_url ? <a className={ENLACE} href={datos!.antecedentes_url} target="_blank" rel="noopener noreferrer">Abrir certificado</a> : <span className="text-texto-sutil">Sin archivo</span>
    if (t === 'red') { const url = datos!.redes[parte.slice(4) as keyof Datos['redes']]; return <a className={ENLACE} href={String(url)} target="_blank" rel="noopener noreferrer">{String(url).replace(/^https?:\/\/(www\.)?/, '')}</a> }
    const r = datos!.referencias[Number(parte.slice(4)) - 1]
    return <span><b>{r.nombre}</b>, {r.cargo}, <a className={ENLACE} href={`tel:${r.telefono}`}>{r.telefono}</a></span>
  }
  const titulo = (parte: ParteVerificacion) => tipoParte(parte) === 'red' ? NOMBRE_RED[parte.slice(4) as keyof typeof NOMBRE_RED] : nombreParte(parte)
  const etiquetaOk = (parte: ParteVerificacion) => ({ documento: 'Aprobada', red: 'Revisada', referencia: 'Confirmada' })[tipoParte(parte)]
  const botonOk = (parte: ParteVerificacion) => ({ documento: 'Aprobar', red: 'Marcar revisada', referencia: 'Confirmada' })[tipoParte(parte)]
  const infoOk = (parte: ParteVerificacion) => ({
    documento: 'Marca este documento como revisado y bueno. Para verificar al compita hacen falta la cédula y los antecedentes aprobados.',
    red: 'Marca esta red como revisada: abre, es pública y parece ser la persona. No frena la verificación.',
    referencia: 'Marca esta referencia como confirmada: la llamaste o le escribiste y confirmó. Cada referencia se marca por separado y no frena la verificación.',
  })[tipoParte(parte)]

  return (
    <section className="space-y-2">
      <TituloBloque>Verificación de identidad</TituloBloque>
      <p className="text-sm font-semibold text-morado-profundo">{resumenRevision(rev, { redes: redes.length, referencias: datos.referencias.length })}</p>
      {fallo && <Aviso tamano="compacto" tono="peligro">{fallo}</Aviso>}
      {aviso && <Aviso tamano="compacto" tono="exito">{aviso}</Aviso>}
      <ul className="divide-y divide-borde rounded-xl border border-borde text-sm">
        {filas.map((parte) => {
          const p = rev[parte]
          const t = tipoParte(parte)
          const esDoc = t === 'documento'
          return (
            <li key={parte} className="space-y-2 px-3 py-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide text-texto-sutil">{titulo(parte)}</p>
                  <div className="[overflow-wrap:anywhere]">{contenido(parte)}</div>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${p?.estado === 'aprobado' ? 'bg-verde-claro text-verde-oscuro' : p?.estado === 'problema' ? 'bg-rojo-claro text-rojo-oscuro' : 'bg-fondo-claro text-texto-medio'}`}>
                  {p?.estado === 'aprobado' ? etiquetaOk(parte) : p?.estado === 'problema' ? (esDoc ? 'Hay un problema' : etiquetaMotivo(parte, p.motivo)) : 'Pendiente'}
                </span>
              </div>
              {p?.estado === 'problema' && (esDoc || p.nota) && <p className="text-texto-medio">{esDoc && <b>{etiquetaMotivo(parte, p.motivo)}</b>}{p.nota ? `${esDoc ? ': ' : ''}${p.nota}` : ''}</p>}
              {p && <p className="text-xs text-texto-sutil">{p.por} · {fecha(p.en)}</p>}
              {conProblema === parte ? (
                <div className="space-y-2 rounded-lg border border-borde bg-fondo-claro p-2">
                  <label className="block text-xs font-bold text-texto-medio">¿Cuál es el problema?
                    <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className="mt-1 block w-full rounded-lg border border-borde bg-blanco px-2 py-1.5 text-sm font-normal">
                      {motivosDe(parte).map((m) => <option key={m.id} value={m.id}>{m.etiqueta}</option>)}
                    </select>
                  </label>
                  <label className="block text-xs font-bold text-texto-medio">{esDoc ? 'Nota para el compita (opcional)' : 'Nota para el equipo (opcional)'}
                    <textarea value={nota} maxLength={NOTA_MAX} onChange={(e) => setNota(e.target.value)} rows={2} className="mt-1 block w-full rounded-lg border border-borde bg-blanco px-2 py-1.5 text-sm font-normal" />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <Boton tamano="chico" variante="peligro" cargando={ocupado === `${parte}:problema`} onClick={() => marcar(parte, 'problema')} info={esDoc ? 'Guarda el problema. Después puedes pedirle al compita que suba otro documento.' : 'Guarda el problema de esta pieza. No se le avisa al compita y no frena la verificación.'}>Guardar problema</Boton>
                    <Boton tamano="chico" variante="secundario" onClick={() => setConProblema(null)} info="Cierra esto sin guardar nada.">Cancelar</Boton>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {p?.estado !== 'aprobado' && <Boton tamano="chico" variante="secundario" cargando={ocupado === `${parte}:aprobado`} onClick={() => marcar(parte, 'aprobado')} info={infoOk(parte)}>{botonOk(parte)}</Boton>}
                  {p?.estado !== 'problema' && <Boton tamano="chico" variante="secundario" onClick={() => abrirProblema(parte)} info={esDoc ? 'Úsalo si no se lee, está cortado, vencido o no coincide. Eliges el motivo y puedes pedirle al compita que lo suba de nuevo, sin rehacer toda la planilla.' : t === 'red' ? 'Úsalo si la red no abre, está privada o no parece ser la persona.' : 'Úsalo si no respondió, no lo confirmó o el número no funciona. Cada referencia se marca por separado.'}>Hay un problema</Boton>}
                  {esDoc && p?.estado === 'problema' && <Boton tamano="chico" variante="primario" cargando={ocupado === `${parte}:pedir`} onClick={() => abrirPedido(parte as 'cedula' | 'antecedentes')} info="Te muestra el mensaje que se le enviaría al compita, para que lo leas y lo edites. No se envía hasta que confirmes. Lo ya aprobado queda aprobado.">Pedir otro documento</Boton>}
                  {p && <Boton tamano="chico" variante="fantasma" cargando={ocupado === `${parte}:pendiente`} onClick={() => marcar(parte, 'pendiente')} info="Quita la marca y vuelve a dejar esta pieza como pendiente.">Dejar pendiente</Boton>}
                </div>
              )}
              {pedido?.doc === parte && (
                <div className="space-y-2 rounded-lg border-2 border-morado-medio bg-blanco p-3">
                  <p className="text-sm font-bold text-morado-profundo">Revisa el mensaje antes de enviarlo a {pedido.nombre}</p>
                  <p className="text-xs text-texto-medio">
                    {pedido.telegram || pedido.correo
                      ? `Saldrá por ${[pedido.telegram ? 'Telegram' : null, pedido.correo ? 'correo' : null].filter(Boolean).join(' y ')}.`
                      : 'No tiene Telegram ni correo: al confirmar solo se genera el enlace para que se lo mandes tú.'}
                  </p>
                  <label className="block text-xs font-bold text-texto-medio">Mensaje (puedes editarlo)
                    <textarea value={pedido.mensaje} maxLength={MENSAJE_MAX} rows={6} onChange={(e) => setPedido({ ...pedido, mensaje: e.target.value })} className="mt-1 block w-full rounded-lg border border-borde bg-blanco px-2 py-1.5 text-sm font-normal" />
                  </label>
                  <p className="rounded-lg bg-fondo-claro px-2 py-1.5 text-xs text-texto-medio">Después del mensaje se agrega solo, sin poder editarlo, el enlace a su «Mi perfil» y esta línea: {pedido.pie}</p>
                  <div className="flex flex-wrap gap-2">
                    <Boton tamano="chico" variante="primario" cargando={ocupado === `${parte}:enviar`} onClick={enviarPedido} info="Envía el mensaje tal como está en el recuadro. Desde ese momento el compita puede subir el documento nuevo desde su perfil.">Enviar este mensaje</Boton>
                    <Boton tamano="chico" variante="secundario" onClick={() => setPedido(null)} info="Cierra esto sin enviar nada.">Cancelar</Boton>
                  </div>
                </div>
              )}
              {enlace?.doc === parte && (
                <p className="flex flex-wrap items-center gap-2 text-xs text-texto-medio">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{enlace.url}</span>
                  <Boton tamano="chico" variante="secundario" onClick={() => navigator.clipboard?.writeText(enlace.url)} info="Copia el enlace para mandárselo por otro canal, por ejemplo WhatsApp.">Copiar enlace</Boton>
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-xs text-texto-sutil">Declaración aceptada el {fecha(datos.declaracion_aceptada_en)} ({datos.declaracion_version}). Los enlaces a los documentos caducan a los 5 minutos.</p>
      <Boton tamano="chico" variante="fantasma" cargando={cargando} onClick={cargar} info="Vuelve a pedir los documentos para tener enlaces nuevos si caducaron.">Actualizar enlaces</Boton>
    </section>
  )
}
