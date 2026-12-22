// CML · Familias sobre Supabase (tablas leads, lead_actividades y lead_responsables; migración 20261221_cml_leads.sql).
// Devuelve exactamente el mismo contrato que el puente de la hoja (LeadCml), así la pantalla del panel no cambia.
// Lee con service_role; escribe SOLO por las funciones cml_*, que hacen cumplir las reglas aunque alguien salte la pantalla.
import { createAdminSupabase } from '@/lib/supabase-server'
import { ErrorFuenteCml, type ContactoCml, type FuenteCml, type LeadCml, type OpcionesCml } from '@/lib/cml-tipos'

// Mismos valores que los CHECK de la migración.
export const ESTADOS_CML = ['Nuevo', 'Contactado', 'Interesado', 'Cliente', 'Perdido']
export const CALIFICACIONES_CML = ['Familia válida', 'Aspirante Compita', 'Prueba', 'No calificado', 'Duplicado']
export const CANALES_CML = ['WhatsApp', 'Llamada', 'Email', 'Otro']
export const RESULTADOS_CML = ['Enviado', 'Respondió', 'Sin respuesta', 'Interesado', 'No interesado', 'Otro']

const COLUMNAS = 'id, codigo, nombre, telefono_e164, ubicacion, origen, medio, campana, estado, calificacion, responsable, proxima_accion, fecha_proxima, motivo_perdida, ultimo_contacto, fecha_conversion, ingreso_en, revision'

export interface FilaLead {
  id: string; codigo: string; nombre: string; telefono_e164: string | null; ubicacion: string
  origen: string; medio: string; campana: string; estado: string; calificacion: string; responsable: string | null
  proxima_accion: string; fecha_proxima: string | null; motivo_perdida: string | null; ultimo_contacto: string | null
  fecha_conversion: string | null; ingreso_en: string; revision: number | string
}

export interface FilaActividad { id: string; fecha_hora: string; canal: string; operador: string; resultado: string; nota: string }

// Mensajes de las funciones SQL que se pueden mostrar tal cual en el panel. Cualquier otro error queda como genérico.
const MENSAJES_PUBLICOS = new Set([
  'Lead no encontrado', 'Operador no válido', 'Conflicto de actividad', 'Indica el siguiente paso y su fecha',
  'La fecha del siguiente paso no puede ser anterior a hoy', 'El lead cambió desde que lo abriste', '«Cliente» exige confirmar el primer pago',
  'Indica el motivo de pérdida', 'Indica la próxima acción y su fecha', 'La fecha de la próxima acción no puede ser anterior a hoy',
])

const diaNY = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' })
const dia = (v: string | null) => (v ?? '').slice(0, 10)

/** El enlace de WhatsApp sale del teléfono ya validado en formato internacional (+código de país), nunca del texto escrito a mano. */
export function enlaceWhatsapp(e164: string | null): string | null {
  return e164 && /^\+[1-9]\d{7,14}$/.test(e164) ? `https://wa.me/${e164.slice(1)}` : null
}

export function leadDesdeFila(f: FilaLead, actividades?: FilaActividad[]): LeadCml {
  const historial: ContactoCml[] | undefined = actividades?.map(a => ({
    id: a.id, fecha: new Date(a.fecha_hora).toISOString(), canal: a.canal, operador: a.operador, resultado: a.resultado, nota: a.nota ?? '',
  }))
  return {
    id: f.codigo, nombre: f.nombre, ubicacion: f.ubicacion ?? '', campana: f.campana ?? '', origen: f.origen ?? '', medio: f.medio ?? '',
    whatsapp: enlaceWhatsapp(f.telefono_e164),
    estado: f.estado, calificacion: f.calificacion ?? '', responsable: f.responsable ?? '',
    ingreso: diaNY.format(new Date(f.ingreso_en)), ingresoExacto: new Date(f.ingreso_en).toISOString(),
    conversion: dia(f.fecha_conversion), ultimoContacto: dia(f.ultimo_contacto),
    accion: f.proxima_accion ?? '', fecha: dia(f.fecha_proxima),
    revision: String(f.revision),
    ...(f.motivo_perdida ? { motivoPerdida: f.motivo_perdida } : {}),
    ...(historial ? { historial } : {}),
  }
}

function rechazo(error: { message?: string } | null | undefined): never {
  const mensaje = error?.message ?? ''
  if (MENSAJES_PUBLICOS.has(mensaje)) throw new ErrorFuenteCml('rechazo', mensaje)
  console.error('[CML supabase]', JSON.stringify({ mensaje: mensaje.slice(0, 200) }))
  throw new ErrorFuenteCml('conexion', 'No se pudo completar la operación en Supabase')
}

async function rpc(fn: string, args: Record<string, unknown>) {
  const { data, error } = await createAdminSupabase().rpc(fn, args)
  if (error) rechazo(error)
  return data
}

export const fuenteSupabaseCml: FuenteCml = {
  async opciones(): Promise<OpcionesCml> {
    const { data, error } = await createAdminSupabase().from('lead_responsables').select('nombre, orden').eq('activo', true).order('orden')
    if (error) rechazo(error)
    return {
      responsables: (data ?? []).map((r: { nombre: string }) => r.nombre),
      estados: [...ESTADOS_CML], calificaciones: [...CALIFICACIONES_CML], canales: [...CANALES_CML], resultados: [...RESULTADOS_CML],
    }
  },

  async listar() {
    const { data, error } = await createAdminSupabase().from('leads').select(COLUMNAS).order('ingreso_en', { ascending: true })
    if (error) rechazo(error)
    return ((data ?? []) as FilaLead[]).map(f => leadDesdeFila(f))
  },

  async ficha(id) {
    const db = createAdminSupabase()
    const { data: fila, error } = await db.from('leads').select(COLUMNAS).eq('codigo', id).maybeSingle()
    if (error) rechazo(error)
    if (!fila) throw new ErrorFuenteCml('rechazo', 'Lead no encontrado')
    const { data: actividades, error: errorActividades } = await db.from('lead_actividades')
      .select('id, fecha_hora, canal, operador, resultado, nota').eq('lead_id', (fila as FilaLead).id).order('fecha_hora', { ascending: false })
    if (errorActividades) rechazo(errorActividades)
    return leadDesdeFila(fila as FilaLead, (actividades ?? []) as FilaActividad[])
  },

  async registrarContacto(c) {
    await rpc('cml_registrar_contacto', {
      p_codigo: c.id, p_id_actividad: `ACT-${crypto.randomUUID()}`, p_operador: c.operador, p_canal: c.canal, p_resultado: c.resultado,
      p_nota: c.nota, p_proxima_accion: c.proximaAccion, p_fecha_proxima: c.fechaProxima || null,
    })
  },

  async guardarSeguimiento(s, actual) {
    const sinCambios = s.estado === actual.estado && s.accion === actual.accion && s.fecha === actual.fecha
      && (s.estado !== 'Perdido' || s.motivo === actual.motivoPerdida)
      && (s.responsable === undefined || s.responsable === actual.responsable)
      && (s.calificacion === undefined || s.calificacion === actual.calificacion)
    if (sinCambios) return 0
    await rpc('cml_actualizar_seguimiento', {
      p_codigo: s.id, p_revision: Number(s.revision), p_actor: s.actor, p_estado: s.estado,
      p_proxima_accion: s.estado === 'Perdido' ? '' : s.accion, p_fecha_proxima: s.estado === 'Perdido' ? null : s.fecha,
      p_motivo_perdida: s.estado === 'Perdido' ? s.motivo : null,
      p_responsable: s.responsable ?? null, p_calificacion: s.calificacion ?? null,
    })
    return 1
  },

  async convertir(id, actor) {
    await rpc('cml_convertir', { p_codigo: id, p_actor: actor })
  },
}
