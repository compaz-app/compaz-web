// Punto rojo de Seguimiento: cuántas conversaciones cliente y compita tienen mensajes nuevos desde la última vez que la persona abrió esa sección.
// Solo cuenta: no lee ni entrega el texto (ver un chat sigue exigiendo su permiso y queda anotado).
import { createAdminSupabase } from '@/lib/supabase-server'
import { esEventoChat } from '@/lib/chat-eventos-texto'

export async function contarChatsNuevos(desde: string): Promise<number> {
  const db = createAdminSupabase()
  const { data, error } = await db.from('mensajes').select('visit_id, contenido').in('origen', ['cliente', 'compita']).gt('created_at', desde).order('created_at', { ascending: false }).limit(500)
  if (error) throw new Error(error.message)
  const visitas = [...new Set((data ?? []).filter((m) => !esEventoChat(String(m.contenido ?? ''))).map((m) => String(m.visit_id)))]
  if (!visitas.length) return 0
  const r = await db.from('visitas').select('usuario_id, compita_id').in('id', visitas)
  if (r.error) throw new Error(r.error.message)
  return new Set((r.data ?? []).map((v) => `${v.usuario_id}:${v.compita_id}`)).size
}
