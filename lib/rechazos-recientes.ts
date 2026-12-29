// Solicitudes que un compita no pudo atender en los últimos 7 días. El portal las dice en la pantalla de inicio, no solo en la campana.
import { createAdminSupabase } from '@/lib/supabase-server'

export async function rechazosRecientes(clienteId: string, ahora: Date = new Date()): Promise<string[]> {
  const desde = new Date(ahora.getTime() - 7 * 86_400_000).toISOString()
  // confirmacion_cliente = false es el cliente diciendo que no: eso no es un rechazo del compita.
  const { data } = await createAdminSupabase().from('solicitudes').select('confirmacion_cliente, compitas(nombre)')
    .eq('cliente_id', clienteId).eq('estado', 'rechazada').gte('respondido_at', desde).limit(5)
  const filas = (data ?? []) as unknown as { confirmacion_cliente: boolean | null; compitas: { nombre: string | null } | null }[]
  return [...new Set(filas.filter((f) => f.confirmacion_cliente !== false).map((f) => String(f.compitas?.nombre ?? 'El compita').split(' ')[0]))]
}
