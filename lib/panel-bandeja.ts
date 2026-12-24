// Datos de la Bandeja del panel nuevo (servidor). La query vive aquí, no en la página.
// El recorte de contactos se aplica ANTES de que los datos viajen al navegador (ver lib/panel-datos.ts).
// Cada tarea lleva su acción principal, calculada con los datos reales y los permisos de quien mira.

import { createAdminSupabase } from '@/lib/supabase-server'
import type { Actor } from '@/lib/permisos'
import { puede } from '@/lib/permisos'
import { recortarTexto } from '@/lib/panel-datos'
import { pausasActivas } from '@/lib/pausas'
import { reportesPendientes } from '@/lib/bloqueos-compita'
import { pendientesDeTodos } from '@/lib/solicitudes-pago'
import { avisoParaInsistir, esperaDeReenvio, estadoInsistenciaCita, reenviosDe } from '@/lib/insistir-aviso'
import { citaVigente, claveDeTareaCita } from '@/lib/tareas-obsoletas'
import { TIPO_TAREA_AYUDA, textosDeTareasAyuda } from '@/lib/ayuda-portal'
import {
  INFO_DECIDIR_CUENTA, INFO_IDENTIDAD_ABRIR, INFO_LLAMADA, INFO_PAGO, INFO_RESPONDER_AYUDA, INFO_RESPONDER_DUDA, INFO_SITIO, PERMISO_FALTA, claseInsistir, idReporteDeNota, ordenarTareas, sinEmojis, textoCerrar, tipoDeAccion,
  type AccionTarea, type TareaBandeja,
} from '@/lib/panel-bandeja-tipos'

export const TOPE_BANDEJA = 500
const TIPOS_ENTIDAD = ['visita', 'compita', 'cliente'] as const

/** Tareas abiertas, ya ordenadas, con su acción y sin teléfonos ni correos si quien mira no tiene el permiso 'telefonos'. */
export async function cargarBandeja(actor: Actor): Promise<TareaBandeja[]> {
  const { data, error } = await createAdminSupabase()
    .from('admin_flags')
    .select('id, entidad_tipo, entidad_id, entidad_nombre, nota, reportado_por, created_at, tipo, prioridad')
    .eq('resuelto', false)
    .order('created_at', { ascending: true })
    .limit(TOPE_BANDEJA)
  if (error) throw new Error(`No se pudo leer la bandeja: ${error.message}`)
  const filas = (data ?? []).map((f): TareaBandeja => ({
    id: String(f.id),
    entidad_tipo: (TIPOS_ENTIDAD as readonly string[]).includes(f.entidad_tipo) ? f.entidad_tipo : 'cliente',
    entidad_id: String(f.entidad_id ?? ''),
    entidad_nombre: sinEmojis(recortarTexto(actor, String(f.entidad_nombre ?? ''))),
    // La nota SIN recortar se usa solo para sacar el id del reporte; al navegador viaja recortada.
    nota: sinEmojis(recortarTexto(actor, String(f.nota ?? ''))),
    reportado_por: String(f.reportado_por ?? ''),
    created_at: String(f.created_at),
    tipo: f.tipo ?? null,
    prioridad: typeof f.prioridad === 'number' ? f.prioridad : null,
  }))
  const ids = new Map((data ?? []).map((f) => [String(f.id), idReporteDeNota(String(f.nota ?? ''))]))
  return ordenarTareas(await conAcciones(actor, filas, ids))
}

async function conAcciones(actor: Actor, tareas: TareaBandeja[], reporteDe: Map<string, string | null>): Promise<TareaBandeja[]> {
  const necesita = (k: string) => tareas.some((t) => tipoDeAccion(t.tipo) === k)
  // Solo se piden los datos de las clases de tarea que hay abiertas.
  const [pausas, reportes, pagos] = await Promise.all([
    necesita('decidir') ? pausasActivas() : [], necesita('llamada') ? reportesPendientes() : [], necesita('pago') ? pendientesDeTodos() : new Map(),
  ])
  // Lo que escribió el cliente desde Ayuda solo viaja a quien puede atenderlo.
  const ayudas = puede(actor, 'atender') ? await textosDeTareasAyuda(tareas.filter((t) => t.tipo === TIPO_TAREA_AYUDA).map((t) => t.id)) : new Map<string, string>()
  return Promise.all(tareas.map(async (t): Promise<TareaBandeja> => {
    const cerrar = (): AccionTarea => ({ tipo: 'cerrar', ...textoCerrar(t.tipo) })
    const bloqueada = (texto: string, motivo: string = PERMISO_FALTA, resumen?: string): AccionTarea => ({ tipo: 'bloqueada', texto, motivo, ...(resumen ? { resumen } : {}) })
    switch (tipoDeAccion(t.tipo)) {
      case 'pago': {
        const sol = pagos.get(t.entidad_id)
        if (!sol) return { ...t, accion: cerrar() }
        return { ...t, accion: puede(actor, 'pagos') ? { tipo: 'pago', texto: 'Confirmar pago', info: INFO_PAGO, monto: Number(sol.monto_usd) || null } : bloqueada('Confirmar pago') }
      }
      case 'decidir': {
        const p = pausas.find((x) => x.persona_id === t.entidad_id && x.rol === t.entidad_tipo)
        if (!p) return { ...t, accion: cerrar() }
        const texto = p.rol === 'compita' ? 'Decidir sobre el compita' : 'Decidir sobre la cuenta'
        return { ...t, accion: puede(actor, 'cuentas') ? { tipo: 'decidir', texto, info: INFO_DECIDIR_CUENTA, pausa: { id: p.id, rol: p.rol, nombre: recortarTexto(actor, p.nombre), reincidente: p.reincidente, visitas_abiertas: p.visitas_abiertas } } : bloqueada(texto) }
      }
      case 'llamada': {
        const r = reportes.find((x) => x.id === reporteDe.get(t.id))
        if (!r) return { ...t, accion: cerrar() }
        return { ...t, accion: { tipo: 'llamada', texto: 'Registrar la llamada', info: INFO_LLAMADA, reporte: {
          id: r.id, compita_nombre: recortarTexto(actor, r.compita_nombre), cliente_nombre: recortarTexto(actor, r.cliente_nombre), motivo: r.motivo, plazo_llamada: r.plazo_llamada, vencido: r.vencido, abiertas: r.abiertas, bloqueo: r.bloqueo,
        } } }
      }
      default: {
        // Insistir con un aviso (solo si hay un aviso que reenviar) o contactar al sitio de una visita donde nadie abre.
        if (t.tipo === 'duda_sin_resolver' && t.entidad_tipo === 'compita') {
          return { ...t, accion: puede(actor, 'atender') ? { tipo: 'responder', texto: 'Responder por Telegram', info: INFO_RESPONDER_DUDA, a: 'compita' } : cerrar() }
        }
        if (t.tipo === TIPO_TAREA_AYUDA) {
          const texto = ayudas.get(t.id)
          return texto ? { ...t, nota: `${t.nota}\n\n${sinEmojis(recortarTexto(actor, texto))}`, accion: { tipo: 'responder', texto: 'Responder al cliente', info: INFO_RESPONDER_AYUDA, a: 'cliente' } } : { ...t, accion: cerrar() }
        }
        if (t.tipo === 'cita_sin_confirmar') {
          // Insistir con una cita no depende de ningún aviso: se le recuerda al compita la propuesta pendiente. Si la cita ya se resolvió, solo queda cerrar la tarea.
          if (!puede(actor, 'atender')) return { ...t, accion: cerrar() }
          const clave = claveDeTareaCita(t.nota)
          const { data: v } = clave ? await createAdminSupabase().from('visitas').select('estado, cita_propuesta_en').eq('id', clave.visitaId).maybeSingle() : { data: null }
          if (!clave || !citaVigente(v as { estado: string; cita_propuesta_en: string | null } | null, clave.version)) return { ...t, accion: cerrar() }
          const r = await estadoInsistenciaCita(clave.visitaId, clave.version)
          const espera = esperaDeReenvio(r)
          const clase = claseInsistir(t)!
          return { ...t, accion: espera ? bloqueada(clase.texto, `${espera.resumen} ${espera.porQue}`, espera.resumen) : { tipo: 'insistir', texto: clase.texto, info: clase.info, reenvios: r.usados } }
        }
        const clase = claseInsistir(t)
        if (clase) {
          if (!puede(actor, 'atender')) return { ...t, accion: cerrar() }
          const aviso = await avisoParaInsistir(t)
          if (!aviso) return { ...t, accion: cerrar() }
          const r = await reenviosDe(aviso.id)
          const espera = esperaDeReenvio(r)
          return { ...t, accion: espera ? bloqueada(clase.texto, `${espera.resumen} ${espera.porQue}`, espera.resumen) : { tipo: 'insistir', texto: clase.texto, info: clase.info, reenvios: r.usados } }
        }
        if (t.tipo === 'llegada_no_es_compita' && t.entidad_tipo === 'visita') {
          // Decisión de seguridad: solo el administrador. Si la visita ya no está detenida, solo queda cerrar la tarea.
          const { data: det } = await createAdminSupabase().from('visitas').select('id').eq('id', t.entidad_id).eq('llegada_rechazo', 'no_compita').maybeSingle()
          if (!det) return { ...t, accion: cerrar() }
          return { ...t, accion: puede(actor, 'raiz') ? { tipo: 'identidad', texto: 'Decidir sobre la identidad', info: INFO_IDENTIDAD_ABRIR, visitaId: t.entidad_id } : bloqueada('Decidir sobre la identidad', 'Solo el administrador puede decidir si la visita continúa o se cancela. Avisa a un administrador ahora: el compita está esperando afuera.') }
        }
        if (t.tipo === 'nadie_abre' && t.entidad_tipo === 'visita') {
          return { ...t, accion: puede(actor, 'telefonos') ? { tipo: 'sitio', texto: 'Contactar al sitio', info: INFO_SITIO, visitaId: t.entidad_id } : bloqueada('Contactar al sitio') }
        }
        return { ...t, accion: cerrar() }
      }
    }
  }))
}
