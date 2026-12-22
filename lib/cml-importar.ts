// CML · Familias: copia única de la hoja 02 («02 · Leads & Clientes») y de «CML · Historial» a Supabase.
//
// Se lee la hoja por el mismo puente de Apps Script que usa el panel (listar + ficha de cada lead) y se arma un plan
// que cumple las reglas de la tabla leads: todo lead abierto con siguiente paso y fecha, todo Perdido con motivo,
// todo Cliente con fecha de conversión, teléfono en formato internacional o vacío. Lo que no encaja se corrige con
// un valor visible («importado sin fecha», «Revisar número») y se informa en el plan; nunca se descarta un lead.
// La ejecución es idempotente (un código CLI- o una actividad que ya existe no se toca), así que puede repetirse.
// Ver app/api/admin/cml/importar/route.ts y docs/cml/cambio-a-supabase.md.
import { createHash } from 'crypto'
import { llamarPuenteCml } from '@/lib/cml-hoja'
import { CALIFICACIONES_CML, CANALES_CML, ESTADOS_CML, RESULTADOS_CML } from '@/lib/cml-supabase'
import { createAdminSupabase } from '@/lib/supabase-server'

export type LeadHojaCrudo = Record<string, unknown>
export type ActividadHojaCrudo = Record<string, unknown>
export type FichaHojaCruda = { lead: LeadHojaCrudo; historial: ActividadHojaCrudo[] }

export interface LeadImportacion {
  codigo: string; nombre: string; telefono_e164: string; telefono_declarado: string; email: string
  ubicacion: string; pais: string; beneficiario: string; parentesco: string; necesidad: string; observaciones: string
  origen: string; medio: string; campana: string
  estado: string; calificacion: string; responsable: string; proxima_accion: string; fecha_proxima: string; motivo_perdida: string
  ultimo_contacto: string; fecha_conversion: string; ingreso: string
}
export interface ActividadImportacion {
  codigo: string; id: string; fecha_hora: string; canal: string; operador: string; resultado: string; nota: string
}
/** Un aviso por cosa corregida. Solo códigos y nombres de campo: nada de datos de la familia. */
export interface AvisoImportacion { codigo: string; aviso: string }
export interface PlanImportacion {
  leads: LeadImportacion[]
  actividades: ActividadImportacion[]
  avisos: AvisoImportacion[]
  /** Leads que no se pueden copiar sin una decisión (hoy: familia válida abierta sin responsable). */
  bloqueados: AvisoImportacion[]
}
export interface OpcionesImportacion { hoy: string; responsables: readonly string[]; responsablePorDefecto?: string }

const texto = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '').trim()
const corta = (s: string, max: number) => (s.length > max ? s.slice(0, max) : s)
const fechaValida = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s

/** Fecha de la hoja a YYYY-MM-DD: acepta ISO (con o sin hora) y dd/mm/aaaa. '' si no se entiende. */
export function diaHoja(v: unknown): string {
  const s = texto(v)
  if (!s) return ''
  const iso = s.slice(0, 10)
  if (fechaValida(iso)) return iso
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) {
    const d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
    if (fechaValida(d)) return d
  }
  return ''
}

/**
 * Teléfono de la hoja a E.164 sin adivinar. Con «+» o «00» se respeta el código de país; un número venezolano
 * local (04xx o 02xx, 11 cifras) pasa a +58; 11 cifras que empiezan por 1 o 12 por 58 se aceptan. Cualquier otra
 * forma (por ejemplo 10 cifras sin código y sin país declarado: puede ser de EE. UU. o de Venezuela) queda vacía con aviso, y el texto
 * original se guarda en telefono_declarado.
 */
export function telefonoHoja(v: unknown, pais = ''): { e164: string; dudoso: boolean } {
  const crudo = texto(v).replace(/^https?:\/\/wa\.me\//i, '')
  if (!crudo) return { e164: '', dudoso: false }
  const limpio = crudo.replace(/[\s().\-\u00a0]/g, '')
  let cifras = ''
  if (limpio.startsWith('+')) cifras = limpio.slice(1).replace(/^0+/, '')
  else if (limpio.startsWith('00')) cifras = limpio.slice(2)
  else if (/^0[24]\d{9}$/.test(limpio)) cifras = `58${limpio.slice(1)}`
  else if (/^1\d{10}$/.test(limpio) || /^58[24]\d{9}$/.test(limpio)) cifras = limpio
  // 10 cifras sin código solo se toman como de EE. UU. si la persona declaró vivir allí.
  else if (/^[2-9]\d{9}$/.test(limpio) && /estados unidos|ee\.?\s?uu|eeuu|\busa\b/i.test(pais)) cifras = `1${limpio}`
  if (/^[1-9]\d{7,14}$/.test(cifras)) return { e164: `+${cifras}`, dudoso: false }
  return { e164: '', dudoso: true }
}

/** Id de actividad de la hoja; si no tiene la forma ACT-uuid, uno fijo derivado de su contenido (repetible). */
export function idActividadHoja(codigo: string, crudo: ActividadHojaCrudo): string {
  const id = texto(crudo.idActividad)
  if (/^ACT-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) return id
  const h = createHash('sha1').update(JSON.stringify([codigo, id, texto(crudo.fechaHora), texto(crudo.canal), texto(crudo.nota)])).digest('hex')
  const variante = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16)
  return `ACT-${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-${variante}${h.slice(17, 20)}-${h.slice(20, 32)}`
}

const PREFIJO_PERDIDO = /^perdido\s*:\s*/i
export const ACCION_IMPORTADA_SIN_FECHA = 'Retomar contacto (importado sin fecha)'
export const MOTIVO_IMPORTADO = 'Sin motivo registrado (importado de la hoja)'

export function planImportacion(fichas: FichaHojaCruda[], o: OpcionesImportacion): PlanImportacion {
  const plan: PlanImportacion = { leads: [], actividades: [], avisos: [], bloqueados: [] }
  const vistos = new Set<string>()
  const responsables = new Set(o.responsables)
  const porDefecto = o.responsablePorDefecto && responsables.has(o.responsablePorDefecto) ? o.responsablePorDefecto : ''

  for (const ficha of fichas) {
    const l = ficha.lead
    const codigo = texto(l.id)
    const avisar = (aviso: string) => plan.avisos.push({ codigo, aviso })
    if (!/^CLI-\d{4,12}$/.test(codigo)) { plan.avisos.push({ codigo: codigo || '(sin código)', aviso: 'Fila sin código CLI- válido: no se copia, revísala en la hoja' }); continue }
    if (vistos.has(codigo)) { avisar('Código repetido en la hoja: se copia solo la primera fila'); continue }
    vistos.add(codigo)

    let estado = texto(l.estado)
    if (!estado) estado = 'Nuevo'
    else if (!ESTADOS_CML.includes(estado)) { avisar(`Estado «${corta(estado, 30)}» desconocido: queda como Nuevo`); estado = 'Nuevo' }

    let calificacion = texto(l.calificacion)
    if (calificacion && !CALIFICACIONES_CML.includes(calificacion)) { avisar('Calificación desconocida: queda sin calificar'); calificacion = '' }

    let responsable = texto(l.responsable)
    if (responsable && !responsables.has(responsable)) { avisar(`Responsable «${corta(responsable, 30)}» no está en la lista: queda sin responsable`); responsable = '' }

    const abierto = estado !== 'Cliente' && estado !== 'Perdido'
    if (abierto && calificacion === 'Familia válida' && !responsable) {
      if (!porDefecto) { plan.bloqueados.push({ codigo, aviso: 'Familia válida abierta sin responsable: indica un responsable por defecto o asígnalo en la hoja' }); continue }
      responsable = porDefecto
      avisar(`Familia válida sin responsable: queda a cargo de ${porDefecto}`)
    }

    let accion = texto(l.proximaAccion)
    let fecha = diaHoja(l.fechaProxima)
    if (texto(l.fechaProxima) && !fecha) avisar('Fecha de próxima acción ilegible')
    let motivo = ''
    let conversion = diaHoja(l.fechaConversion)
    if (estado === 'Perdido') {
      // El panel guarda el motivo como «Perdido: <motivo>»; si se cerró a mano, la próxima acción suele explicar por qué.
      motivo = accion.replace(PREFIJO_PERDIDO, '').trim()
      if (!motivo) { motivo = MOTIVO_IMPORTADO; avisar('Perdido sin motivo: se anota «sin motivo registrado»') }
      accion = ''; fecha = ''
    } else if (estado === 'Cliente') {
      accion = ''; fecha = ''
      if (!conversion) { conversion = o.hoy; avisar('Cliente sin fecha de conversión: se usa la fecha de la copia') }
    } else {
      if (PREFIJO_PERDIDO.test(accion)) accion = ''
      if (!accion && !fecha) { accion = ACCION_IMPORTADA_SIN_FECHA; fecha = o.hoy; avisar('Lead abierto sin siguiente paso: queda «retomar contacto» para hoy') }
      else if (!fecha) { fecha = o.hoy; avisar('Siguiente paso sin fecha: queda para hoy') }
      else if (!accion) { accion = ACCION_IMPORTADA_SIN_FECHA; avisar('Fecha sin siguiente paso: queda «retomar contacto»') }
    }

    const telefonoCrudo = texto(l.whatsapp)
    const telefono = telefonoHoja(telefonoCrudo, texto(l.pais))
    if (telefono.dudoso) avisar('Teléfono sin código de país claro: queda vacío, con el número original guardado para revisarlo')

    let email = texto(l.email).toLowerCase()
    if (email && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100)) { avisar('Correo con forma inválida: no se copia'); email = '' }

    let nombre = corta(texto(l.nombre), 100)
    if (!nombre) { nombre = `Sin nombre (${codigo})`; avisar('Lead sin nombre') }

    plan.leads.push({
      codigo, nombre, telefono_e164: telefono.e164, telefono_declarado: corta(telefonoCrudo, 30), email,
      ubicacion: corta(texto(l.ubicacion), 100), pais: corta(texto(l.pais), 60), beneficiario: corta(texto(l.beneficiario), 100),
      parentesco: corta(texto(l.parentesco), 60), necesidad: corta(texto(l.necesidad), 500), observaciones: corta(texto(l.observaciones), 1000),
      origen: corta(texto(l.origen), 100), medio: corta(texto(l.medio), 100), campana: corta(texto(l.campana), 100),
      estado, calificacion, responsable, proxima_accion: corta(accion, 500), fecha_proxima: fecha, motivo_perdida: corta(motivo, 200),
      ultimo_contacto: diaHoja(l.ultimoContacto), fecha_conversion: estado === 'Cliente' ? conversion : '', ingreso: diaHoja(l.fechaEntrada),
    })

    const operadorPorDefecto = responsable || o.responsables[0] || ''
    for (const a of Array.isArray(ficha.historial) ? ficha.historial : []) {
      const fechaHora = texto(a.fechaHora)
      if (!fechaHora || !Number.isFinite(Date.parse(fechaHora))) { avisar('Actividad sin fecha y hora legible: no se copia'); continue }
      const notas: string[] = []
      let canal = texto(a.canal)
      if (!CANALES_CML.includes(canal)) { if (canal) notas.push(`Canal en la hoja: ${corta(canal, 40)}`); canal = 'Otro' }
      let resultado = texto(a.resultado)
      if (!RESULTADOS_CML.includes(resultado)) { if (resultado) notas.push(`Resultado en la hoja: ${corta(resultado, 40)}`); resultado = 'Otro' }
      let operador = texto(a.operador)
      if (!responsables.has(operador)) {
        notas.push(`Registrado en la hoja por: ${corta(operador || 'sin operador', 40)}`)
        operador = operadorPorDefecto
        if (!operador) { avisar('Actividad sin operador válido: no se copia'); continue }
      }
      const nota = [notas.length ? `[${notas.join(' · ')}]` : '', texto(a.nota)].filter(Boolean).join(' ')
      plan.actividades.push({ codigo, id: idActividadHoja(codigo, a), fecha_hora: new Date(fechaHora).toISOString(), canal, operador, resultado, nota: corta(nota, 500) })
    }
  }
  return plan
}

/** Resumen sin datos personales, para mostrar el ensayo. */
export function resumenPlan(plan: PlanImportacion) {
  const porEstado: Record<string, number> = {}
  for (const l of plan.leads) porEstado[l.estado] = (porEstado[l.estado] ?? 0) + 1
  return {
    leads: plan.leads.length,
    actividades: plan.actividades.length,
    porEstado,
    sinTelefono: plan.leads.filter(l => !l.telefono_e164).length,
    avisos: plan.avisos,
    bloqueados: plan.bloqueados,
  }
}

// ── Lectura de la hoja y ejecución ────────────────────────────────────────────

export class ErrorImportacionCml extends Error {
  constructor(public tipo: 'sin_migracion' | 'bloqueado' | 'lectura' | 'escritura', mensaje: string) { super(mensaje); this.name = 'ErrorImportacionCml' }
}

/** Responsables activos de Supabase (también confirma que la migración está aplicada). */
async function responsablesSupabase(): Promise<string[]> {
  const { data, error } = await createAdminSupabase().from('lead_responsables').select('nombre, orden').eq('activo', true).order('orden')
  if (error) throw new ErrorImportacionCml('sin_migracion', 'Falta aplicar la migración del CML en Supabase.')
  return ((data ?? []) as { nombre: string }[]).map(r => r.nombre)
}

/** Lee toda la hoja 02 con su historial por el puente (lista y luego la ficha de cada lead, de 4 en 4). */
export async function leerHojaCompleta(): Promise<FichaHojaCruda[]> {
  const lista = (await llamarPuenteCml('listar')) as unknown
  if (!Array.isArray(lista)) throw new ErrorImportacionCml('lectura', 'La hoja devolvió una lista inválida.')
  const codigos = lista.map(f => texto((f as LeadHojaCrudo)?.id)).filter(Boolean)
  const fichas: FichaHojaCruda[] = []
  for (let i = 0; i < codigos.length; i += 4) {
    const tanda = await Promise.all(codigos.slice(i, i + 4).map(async codigo => {
      const f = (await llamarPuenteCml('ficha', { idLead: codigo })) as unknown as FichaHojaCruda
      if (!f || typeof f !== 'object' || !f.lead || texto(f.lead.id) !== codigo) throw new ErrorImportacionCml('lectura', `Ficha inválida para ${codigo}.`)
      return { lead: f.lead, historial: Array.isArray(f.historial) ? f.historial : [] }
    }))
    fichas.push(...tanda)
  }
  return fichas
}

export interface ResultadoImportacion {
  ejecutado: boolean
  plan: ReturnType<typeof resumenPlan>
  leads?: { importados: number; existentes: number }
  actividades?: { importadas: number; existentes: number }
}

/**
 * Ensayo (ejecutar=false, por defecto): lee y arma el plan sin escribir nada.
 * Ejecución: escribe con cml_importar_lead y cml_importar_actividad; si hay bloqueados no escribe nada.
 */
export async function importarHojaCml(o: { ejecutar: boolean; hoy: string; responsablePorDefecto?: string }): Promise<ResultadoImportacion> {
  const responsables = await responsablesSupabase()
  const plan = planImportacion(await leerHojaCompleta(), { hoy: o.hoy, responsables, responsablePorDefecto: o.responsablePorDefecto })
  const resumen = resumenPlan(plan)
  if (!o.ejecutar) return { ejecutado: false, plan: resumen }
  if (plan.bloqueados.length) throw new ErrorImportacionCml('bloqueado', 'Hay leads que necesitan una decisión antes de copiar; no se escribió nada.')

  const admin = createAdminSupabase()
  const leads = { importados: 0, existentes: 0 }
  for (const l of plan.leads) {
    const { data, error } = await admin.rpc('cml_importar_lead', { p: l })
    if (error) throw new ErrorImportacionCml('escritura', `No se pudo copiar ${l.codigo}; la copia es repetible, se puede volver a ejecutar.`)
    if (data === 'importado') leads.importados++; else leads.existentes++
  }
  const actividades = { importadas: 0, existentes: 0 }
  for (const a of plan.actividades) {
    const { data, error } = await admin.rpc('cml_importar_actividad', {
      p_codigo: a.codigo, p_id: a.id, p_fecha_hora: a.fecha_hora, p_canal: a.canal, p_operador: a.operador, p_resultado: a.resultado, p_nota: a.nota,
    })
    if (error) throw new ErrorImportacionCml('escritura', `No se pudo copiar una actividad de ${a.codigo}; la copia es repetible, se puede volver a ejecutar.`)
    if (data === 'importado') actividades.importadas++; else actividades.existentes++
  }
  return { ejecutado: true, plan: resumen, leads, actividades }
}
