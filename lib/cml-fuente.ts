// CML · Familias: de dónde lee y escribe el panel.
//
// La elige el interruptor único de la base (lib/cml-interruptor.ts):
//   · apagado, o sin la migración aplicada: la hoja 02 del Centro de Mando por el puente de Apps Script (lib/cml-hoja.ts).
//   · encendido: las tablas leads y lead_actividades (lib/cml-supabase.ts, migración 20261221_cml_leads.sql).
// Volver atrás es apagar el interruptor, sin desplegar: la pantalla y la ruta son las mismas para las dos fuentes.
import { cmlEnSupabase } from '@/lib/cml-interruptor'
import { fichaPuente, listaPuente, llamarPuenteCml, opcionesPuente, puenteConEventos, type AccionCml } from '@/lib/cml-hoja'
import { fuenteSupabaseCml } from '@/lib/cml-supabase'
import { ErrorFuenteCml, type FuenteCml } from '@/lib/cml-tipos'

export { ErrorFuenteCml } from '@/lib/cml-tipos'
export type { ContactoNuevoCml, FuenteCml, SeguimientoNuevoCml } from '@/lib/cml-tipos'

export type NombreFuenteCml = 'hoja' | 'supabase'

export async function nombreFuenteCml(): Promise<NombreFuenteCml> {
  return (await cmlEnSupabase()) ? 'supabase' : 'hoja'
}

// ── Fuente «hoja»: el puente de Apps Script de siempre ────────────────────────

const fuenteHojaCml: FuenteCml = {
  // Puente v3 (Apps Script): un evento por llamada, atómico e idempotente por idActividad.
  async registrarEvento(idLead, idActividad, evento) { await llamarPuenteCml('registrarEvento', { idLead, idActividad, ...evento }) },
  opciones: async () => { const o = await llamarPuenteCml('opciones'); return { ...opcionesPuente(o), ...(puenteConEventos(o) ? { eventos: true } : {}) } },
  listar: async () => listaPuente(await llamarPuenteCml('listar')),
  ficha: async id => fichaPuente(await llamarPuenteCml('ficha', { idLead: id }), id),
  async registrarContacto(c) {
    await llamarPuenteCml('registrarContacto', {
      idLead: c.id, operador: c.operador, canal: c.canal, resultado: c.resultado, nota: c.nota,
      ...(c.proximaAccion ? { proximaAccion: c.proximaAccion, fechaProxima: c.fechaProxima } : {}),
    })
  },
  async guardarSeguimiento(s, actual) {
    // La hoja no tiene columna de motivo: un Perdido guarda el motivo como próxima acción, sin fecha.
    const accion = s.estado === 'Perdido' ? `Perdido: ${s.motivo}` : s.accion
    const fecha = s.estado === 'Perdido' ? '' : s.fecha
    const plan: [AccionCml, Record<string, unknown>][] = []
    if (s.estado !== actual.estado || accion !== actual.accion || fecha !== actual.fecha) plan.push(['actualizarEstado', { idLead: s.id, estado: s.estado, proximaAccion: accion, fechaProxima: fecha }])
    if (s.responsable !== undefined && s.responsable !== actual.responsable) plan.push(['asignar', { idLead: s.id, responsable: s.responsable }])
    if (s.calificacion !== undefined && s.calificacion !== actual.calificacion) plan.push(['calificar', { idLead: s.id, calificacion: s.calificacion }])
    let hechas = 0
    try {
      for (const [accionPuente, datos] of plan) { await llamarPuenteCml(accionPuente, datos); hechas++ }
    } catch (e) {
      if (hechas) throw new ErrorFuenteCml('parcial', 'Se guardaron algunos cambios. Actualiza la ficha antes de reintentar.')
      throw e
    }
    return hechas
  },
  async convertir(id) {
    await llamarPuenteCml('actualizarEstado', { idLead: id, estado: 'Cliente', confirmarPago: true })
  },
}

export function fuenteCml(nombre: NombreFuenteCml): FuenteCml {
  return nombre === 'supabase' ? fuenteSupabaseCml : fuenteHojaCml
}
