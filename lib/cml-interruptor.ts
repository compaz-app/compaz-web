// CML · Familias: el interruptor único del cambio a Supabase (tabla cml_interruptores, clave cml_supabase).
//
// Apagado (o si la tabla aún no existe): el panel lee la hoja 02 por el puente, como siempre, y las familias de la
// web siguen llegando a la hoja por la sincronización horaria del CMC.
// Encendido: el panel lee Supabase, cada familia nueva crea su lead allí (disparador en postulaciones) y el CMC deja
// de recibir las familias que ya tienen lead. Un solo UPDATE lo enciende o lo apaga; ver docs/cml/cambio-a-supabase.md.
import { createAdminSupabase } from '@/lib/supabase-server'

export type EstadoInterruptorCml = { activo: boolean; desde: string | null }

/** Lee el interruptor. Ante cualquier error (tabla sin crear, red) responde apagado: lo de siempre. */
export async function interruptorCml(): Promise<EstadoInterruptorCml> {
  try {
    const { data, error } = await createAdminSupabase()
      .from('cml_interruptores')
      .select('activo, cambiado_en')
      .eq('clave', 'cml_supabase')
      .maybeSingle()
    if (error || !data) return { activo: false, desde: null }
    const fila = data as { activo: boolean; cambiado_en: string | null }
    return { activo: fila.activo === true, desde: fila.activo === true ? fila.cambiado_en ?? null : null }
  } catch {
    return { activo: false, desde: null }
  }
}

export async function cmlEnSupabase(): Promise<boolean> {
  return (await interruptorCml()).activo
}
