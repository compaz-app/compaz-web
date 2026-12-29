// ¿Hay un compita en camino ahora mismo? Lo dice el portal arriba de todo, en cualquier pestaña, hasta que llega.
import { createAdminSupabase } from '@/lib/supabase-server'

const HORAS_VISIBLE = 6

export async function compitaEnCamino(clienteId: string, ahora: Date = new Date()): Promise<{ nombre: string } | null> {
  const db = createAdminSupabase()
  const desde = new Date(ahora.getTime() - HORAS_VISIBLE * 3_600_000).toISOString()
  const { data } = await db.from('novedades_cliente').select('entidad_id').eq('usuario_id', clienteId).eq('tipo', 'compita_en_camino').gte('creada_en', desde).order('creada_en', { ascending: false }).limit(1)
  const visitaId = (data?.[0] as { entidad_id: string | null } | undefined)?.entidad_id
  if (!visitaId) return null
  const { data: v } = await db.from('visitas').select('estado, llegada_en, compitas(nombre)').eq('id', visitaId).eq('usuario_id', clienteId).maybeSingle()
  const visita = v as unknown as { estado: string; llegada_en: string | null; compitas: { nombre: string | null } | null } | null
  if (!visita || visita.estado !== 'programada' || visita.llegada_en) return null
  return { nombre: String(visita.compitas?.nombre ?? 'Tu compita').split(' ')[0] }
}
