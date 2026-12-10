// "Ver como…": búsqueda de personas para que el equipo vea el sistema desde su lado, solo lectura y sin contactos. Datos del servidor.
import { createAdminSupabase } from '@/lib/supabase-server'

export interface ResultadoVerComo { tipo: 'cliente' | 'compita'; id: string; nombre: string; zona: string | null; demo: boolean; detalle: string }

/** Texto de búsqueda saneado: sin comodiles de patrón ni comas (rompen el filtro). Mínimo 2 letras. */
export function limpiarBusqueda(q: unknown): string {
  const t = typeof q === 'string' ? q.replace(/[%_,()\\*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) : ''
  return t.length >= 2 ? t : ''
}

export const MAX_RESULTADOS_VER_COMO = 20
export const RECIENTES_POR_LADO = 8

export async function buscarPersonas(q: string): Promise<ResultadoVerComo[]> {
  // Sin texto: los más recientes de cada lado, para entrar sin saber ningún nombre.
  const db = createAdminSupabase()
  const patron = `%${q}%`
  const consultaCl = db.from('usuarios').select('id, nombre, zona, plan, eliminada_en').is('eliminada_en', null)
  const consultaCo = db.from('compitas').select('id, nombre, apellido, zona, estado, verificado, es_demo')
  const [{ data: cl }, { data: co }] = await Promise.all(q
    ? [consultaCl.ilike('nombre', patron).order('nombre').limit(MAX_RESULTADOS_VER_COMO), consultaCo.or(`nombre.ilike.${patron},apellido.ilike.${patron}`).order('nombre').limit(MAX_RESULTADOS_VER_COMO)]
    : [consultaCl.order('created_at', { ascending: false }).limit(RECIENTES_POR_LADO), consultaCo.order('created_at', { ascending: false }).limit(RECIENTES_POR_LADO)])
  const clientes: ResultadoVerComo[] = ((cl ?? []) as { id: string; nombre: string | null; zona: string | null; plan: string | null }[]).map((c) => ({
    tipo: 'cliente', id: c.id, nombre: c.nombre || 'Sin nombre', zona: c.zona ?? null, demo: false, detalle: c.plan ? `Plan ${c.plan}` : 'Sin plan',
  }))
  const compitas: ResultadoVerComo[] = ((co ?? []) as { id: string; nombre: string | null; apellido: string | null; zona: string | null; estado: string | null; verificado: boolean | null; es_demo: boolean | null }[]).map((c) => ({
    tipo: 'compita', id: c.id, nombre: [c.nombre, c.apellido].filter(Boolean).join(' ') || 'Sin nombre', zona: c.zona ?? null, demo: !!c.es_demo,
    detalle: `${c.estado === 'activo' ? 'Activo' : 'Inactivo'}, ${c.verificado ? 'verificado' : 'sin verificar'}`,
  }))
  return [...clientes, ...compitas].slice(0, q ? MAX_RESULTADOS_VER_COMO : RECIENTES_POR_LADO * 2)
}

export interface VistaCompita {
  perfil: Record<string, unknown>
  telegramVinculado: boolean
  solicitudes: { id: string; estado: string; cliente: string; fecha: string }[]
  visitas: { id: string; estado: string; fecha: string }[]
}

const CAMPOS = 'id, nombre, apellido, zona, estado, verificado, telegram_chat_id, es_demo, foto_url, descripcion, servicios, youtube_url, visitas_realizadas, rating_promedio, total_ratings, horarios_disponibles, created_at'

/** Lo que el compita ve de su propio trabajo, sin teléfonos ni correos ni el id de Telegram (solo si lo vinculó). */
export async function cargarVistaCompita(id: string): Promise<VistaCompita | null> {
  const db = createAdminSupabase()
  const { data: c } = await db.from('compitas').select(CAMPOS).eq('id', id).maybeSingle()
  if (!c) return null
  const [{ data: sol }, { data: vis }] = await Promise.all([
    db.from('solicitudes').select('id, estado, created_at, usuario_id').eq('compita_id', id).order('created_at', { ascending: false }).limit(15),
    db.from('visitas').select('id, estado, created_at').eq('compita_id', id).order('created_at', { ascending: false }).limit(15),
  ])
  const filas = (sol ?? []) as { id: string; estado: string; created_at: string; usuario_id: string | null }[]
  const ids = [...new Set(filas.map((s) => s.usuario_id).filter((x): x is string => !!x))]
  const nombres = new Map<string, string>()
  if (ids.length) {
    const { data: us } = await db.from('usuarios').select('id, nombre').in('id', ids)
    for (const u of (us ?? []) as { id: string; nombre: string | null }[]) nombres.set(u.id, (u.nombre || '').split(' ')[0] || 'Cliente')
  }
  const { telegram_chat_id, ...perfil } = c as Record<string, unknown> & { telegram_chat_id?: string | null }
  return {
    perfil, telegramVinculado: !!telegram_chat_id,
    solicitudes: filas.map((s) => ({ id: s.id, estado: s.estado, cliente: (s.usuario_id && nombres.get(s.usuario_id)) || 'Cliente', fecha: s.created_at })),
    visitas: ((vis ?? []) as { id: string; estado: string; created_at: string }[]).map((v) => ({ id: v.id, estado: v.estado, fecha: v.created_at })),
  }
}
