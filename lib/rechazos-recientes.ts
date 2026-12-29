// Solicitudes que un compita no pudo atender en los últimos 7 días. El portal las dice en la pantalla de inicio, no solo en la campana.
import { createAdminSupabase } from '@/lib/supabase-server'

export async function rechazosRecientes(clienteId: string, ahora: Date = new Date()): Promise<string[]> {
  const desde = new Date(ahora.getTime() - 7 * 86_400_000).toISOString()
  const db = createAdminSupabase()
  // confirmacion_cliente = false es el cliente diciendo que no: eso no es un rechazo del compita.
  const { data } = await db.from('solicitudes').select('compita_id, respondido_at, confirmacion_cliente, compitas(nombre)')
    .eq('cliente_id', clienteId).eq('estado', 'rechazada').gte('respondido_at', desde).limit(5)
  const filas = (data ?? []) as unknown as { compita_id: string; respondido_at: string; confirmacion_cliente: boolean | null; compitas: { nombre: string | null } | null }[]
  if (!filas.length) return []
  // Si después pidió a alguien, o ese mismo compita ya tiene otra solicitud viva, el aviso quedó viejo y no se muestra.
  const { data: otras } = await db.from('solicitudes').select('compita_id, estado, created_at').eq('cliente_id', clienteId).neq('estado', 'rechazada')
  const vivas = (otras ?? []) as { compita_id: string; estado: string; created_at: string }[]
  const vigentes = filas.filter((f) => f.confirmacion_cliente !== false
    && !vivas.some((v) => new Date(v.created_at).getTime() > new Date(f.respondido_at).getTime() || (v.compita_id === f.compita_id && ['pendiente', 'aceptada'].includes(v.estado))))
  return [...new Set(vigentes.map((f) => String(f.compitas?.nombre ?? 'El compita').split(' ')[0]))]
}
