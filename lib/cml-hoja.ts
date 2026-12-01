import type { ContactoCml, LeadCml, OpcionesCml } from './cml-tipos'

export type AccionCml = 'opciones' | 'listar' | 'ficha' | 'asignar' | 'calificar' | 'registrarContacto' | 'actualizarEstado'
type Datos = Record<string, unknown>
type Fetch = typeof fetch

type LeadPuente = Record<'id' | 'fechaEntrada' | 'nombre' | 'whatsapp' | 'ubicacion' | 'estado' | 'responsable' | 'ultimoContacto' | 'proximaAccion' | 'fechaProxima' | 'campana' | 'calificacion', string>
type FichaPuente = { lead: LeadPuente & Record<'email' | 'pais' | 'beneficiario' | 'parentesco' | 'necesidad' | 'origen' | 'medio' | 'observaciones' | 'fechaConversion', string>; historial: ActividadPuente[] }
type ActividadPuente = Record<'idActividad' | 'fechaHora' | 'canal' | 'operador' | 'resultado' | 'nota', string>
interface DatosPorAccion {
  opciones: OpcionesCml
  listar: LeadPuente[]
  ficha: FichaPuente
  asignar: { idLead: string; responsable: string }
  calificar: { idLead: string; calificacion: string }
  registrarContacto: { idLead: string; idActividad: string }
  actualizarEstado: { idLead: string; estado: string }
}

type FasePuenteCml = 'config' | 'fetch' | 'http' | 'json' | 'puente'

export class ErrorPuenteCml extends Error {
  constructor(readonly fase: FasePuenteCml, mensaje: string, readonly http?: number, causa?: unknown) {
    super(mensaje)
    this.name = causa instanceof SyntaxError ? 'SyntaxError'
      : causa instanceof TypeError ? 'TypeError'
      : causa instanceof DOMException && causa.name === 'TimeoutError' ? 'TimeoutError'
      : 'ErrorPuenteCml'
  }
}

export function leerConfiguracionPuenteCml() {
  return { url: process.env.CML_PUENTE_URL?.trim(), token: process.env.CML_PUENTE_TOKEN?.trim() }
}

const erroresPuente = new Set([
  'No autorizado', 'Lead no encontrado', 'ID de lead inválido',
  '«Cliente» exige confirmar el primer pago', 'Ocupado, inténtalo de nuevo', 'Error interno',
])

export async function llamarPuenteCml<A extends AccionCml>(accion: A, datos: Datos = {}, enviar: Fetch = fetch): Promise<DatosPorAccion[A]> {
  if (typeof window !== 'undefined') throw new ErrorPuenteCml('config', 'El puente requiere ejecución en el servidor')
  const { url: urlConfigurada, token } = leerConfiguracionPuenteCml()
  if (!urlConfigurada || !token) throw new ErrorPuenteCml('config', 'Falta una variable del puente o su valor está vacío')
  let url: URL
  try { url = new URL(urlConfigurada) } catch (e) { throw new ErrorPuenteCml('config', 'URL inválida', undefined, e) }
  if (url.protocol !== 'https:' || url.hostname !== 'script.google.com' || url.port || url.username || url.password || url.search || url.hash || !/^\/macros\/s\/[^/]+\/exec$/.test(url.pathname)) throw new ErrorPuenteCml('config', 'La URL debe apuntar a un despliegue de Apps Script')
  let respuesta: Response
  try {
    respuesta = await enviar(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ token, accion, datos }), redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(20000) })
  } catch (e) { throw new ErrorPuenteCml('fetch', 'Falló la solicitud al puente', undefined, e) }
  if (!respuesta.ok) throw new ErrorPuenteCml('http', 'El puente devolvió un estado HTTP de error', respuesta.status)
  let contenido: unknown
  try { contenido = await respuesta.json() } catch (e) { throw new ErrorPuenteCml('json', 'No se pudo leer el JSON del puente', respuesta.status, e) }
  const objeto = registro(contenido)
  if (!objeto || typeof objeto.ok !== 'boolean') throw new ErrorPuenteCml('json', 'Respuesta fuera del contrato del puente', respuesta.status)
  if (!objeto.ok) {
    const mensaje = typeof objeto.error === 'string' && erroresPuente.has(objeto.error) ? objeto.error : 'El puente rechazó la operación'
    throw new ErrorPuenteCml('puente', mensaje, respuesta.status)
  }
  return objeto.data as DatosPorAccion[A]
}

export function registro(v: unknown): Datos | null {
  return v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Datos : null
}

const texto = (v: unknown) => typeof v === 'string' ? v.trim() : ''
const listaTexto = (v: unknown): string[] => {
  if (!Array.isArray(v) || v.some(x => typeof x !== 'string')) throw new ErrorPuenteCml('json', 'Lista de opciones inválida', 200)
  return [...new Set(v.map(texto))]
}

export function opcionesPuente(v: unknown): OpcionesCml {
  const o = registro(v)
  if (!o) throw new ErrorPuenteCml('json', 'Opciones inválidas', 200)
  return { responsables: listaTexto(o.responsables), estados: listaTexto(o.estados), calificaciones: listaTexto(o.calificaciones), canales: listaTexto(o.canales), resultados: listaTexto(o.resultados) }
}

export function idCml(v: unknown): v is string { return typeof v === 'string' && /^CLI-\d{1,12}$/.test(v) }
export function fechaCml(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const t = Date.parse(v)
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v
}

function fechaHora(v: unknown) {
  const s = texto(v)
  return /T/.test(s) && Number.isFinite(Date.parse(s)) ? new Date(s).toISOString() : undefined
}

function dia(v: unknown) { const s = texto(v).slice(0, 10); return fechaCml(s) ? s : '' }

function contacto(v: unknown): ContactoCml | null {
  const o = registro(v)
  if (!o) return null
  const fecha = fechaHora(o.fechaHora)
  const canal = texto(o.canal)
  const id = texto(o.idActividad)
  if (!id || !fecha || !canal) return null
  return { id, fecha, canal, operador: texto(o.operador), resultado: texto(o.resultado), nota: texto(o.nota) }
}

function leadPuente(v: unknown, historial?: unknown[]): LeadCml | null {
  const o = registro(v)
  const id = o?.id
  if (!o || !idCml(id)) return null
  const telefono = texto(o.whatsapp)
  const numero = telefono.replace(/^https:\/\/wa\.me\//, '')
  const whatsapp = /^[+]?[1-9]\d{7,14}$/.test(numero) ? `https://wa.me/${numero.replace(/^\+/, '')}` : null
  const estado = texto(o.estado)
  const calificacion = texto(o.calificacion)
  const responsable = texto(o.responsable)
  const accion = texto(o.proximaAccion)
  const fecha = dia(o.fechaProxima)
  return { id, nombre: texto(o.nombre), ubicacion: texto(o.ubicacion), campana: texto(o.campana), origen: texto(o.origen), medio: texto(o.medio), whatsapp,
    estado, calificacion, responsable, ingreso: dia(o.fechaEntrada), conversion: dia(o.fechaConversion), ultimoContacto: dia(o.ultimoContacto), accion, fecha,
    revision: JSON.stringify([estado, calificacion, responsable, accion, fecha]),
    historial: historial?.map(contacto).filter((h): h is ContactoCml => h !== null) }
}

export function listaPuente(v: unknown) {
  if (!Array.isArray(v)) throw new ErrorPuenteCml('json', 'Bandeja inválida', 200)
  return v.map(fila => leadPuente(fila)).filter((f): f is LeadCml => f !== null)
}

export function fichaPuente(v: unknown, id: string) {
  const o = registro(v)
  if (!Array.isArray(o?.historial)) throw new ErrorPuenteCml('json', 'Historial inválido', 200)
  const lead = leadPuente(o.lead, o.historial)
  if (lead?.id !== id) throw new ErrorPuenteCml('json', 'Ficha inválida', 200)
  return lead
}
