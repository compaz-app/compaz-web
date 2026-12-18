// /api/visita/llegada — el cliente ve si su compita llegó y si nadie abre.
// GET: estado de la llegada, los minutos que quedan de espera y lo necesario para comparar la selfie (foto de perfil del compita y respuesta dada).
// POST { accion: 'ya_abro' }: detiene la cuenta atrás. POST { accion: 'rechazar', motivo: 'no_compita' | 'no_casa' | 'no_se_ve' }: el cliente dice que la selfie no corresponde.
import { NextRequest } from 'next/server'
import { getClienteActivo } from '@/lib/auth'
import { createAdminSupabase } from '@/lib/supabase-server'
import { getAjustes } from '@/lib/ajustes'
import { clienteYaAbre } from '@/lib/llegada'
import { rechazarLlegada, RECHAZOS_LLEGADA, type RechazoLlegada } from '@/lib/llegada-selfie'
import { ok, err, unauthorized } from '@/lib/api'

async function visitaDelCliente(userId: string) {
  const { data } = await createAdminSupabase().from('visitas')
    .select('id, estado, llegada_en, llegada_foto_id, sin_acceso_en').eq('usuario_id', userId).eq('estado', 'programada').order('created_at', { ascending: false }).limit(1).maybeSingle()
  return data as { id: string; estado: string; llegada_en: string | null; llegada_foto_id: string | null; sin_acceso_en: string | null } | null
}

async function visitaConSelfie(userId: string) {
  const { data } = await createAdminSupabase().from('visitas')
    .select('id, estado, llegada_en, llegada_foto_id, sin_acceso_en, llegada_rechazo, llegada_resolucion, compita:compitas(nombre, foto_url)').eq('usuario_id', userId).in('estado', ['programada', 'confirmando_inicio']).order('created_at', { ascending: false }).limit(1).maybeSingle()
  return data as unknown as { id: string; estado: string; llegada_en: string | null; llegada_foto_id: string | null; sin_acceso_en: string | null; llegada_rechazo: RechazoLlegada | null; llegada_resolucion: string | null; compita: { nombre: string; foto_url: string | null } | null } | null
}

export async function GET() {
  const user = await getClienteActivo()
  if (!user) return unauthorized()
  const v = await visitaConSelfie(user.id)
  if (!v || !v.llegada_en) return ok({ llego: false })
  const espera = Number((await getAjustes()).nadie_abre_espera_min)
  const restantes = v.sin_acceso_en ? Math.max(0, Math.ceil(espera - (Date.now() - new Date(v.sin_acceso_en).getTime()) / 60_000)) : null
  return ok({ llego: true, llegada_en: v.llegada_en, tiene_foto: !!v.llegada_foto_id, nadie_abre: !!v.sin_acceso_en, minutos_restantes: restantes, espera_min: espera, rechazo: v.llegada_rechazo, identidad_verificada: v.llegada_resolucion === 'identidad_confirmada', compita_nombre: v.compita?.nombre ?? null, compita_foto: v.compita?.foto_url ?? null })
}

export async function POST(req: NextRequest) {
  const user = await getClienteActivo()
  if (!user) return unauthorized()
  const b = await req.json().catch(() => null) as { accion?: string; motivo?: string } | null
  if (b?.accion === 'rechazar') {
    if (!b.motivo || !(RECHAZOS_LLEGADA as readonly string[]).includes(b.motivo)) return err('Respuesta inválida')
    const v = await visitaConSelfie(user.id)
    if (!v || !v.llegada_en) return err('No hay una selfie para revisar', 404)
    const r = await rechazarLlegada(v.id, user.id, b.motivo as RechazoLlegada)
    return r.ok ? ok({ registrado: true }) : r.motivo === 'ya_respondido' ? ok({ registrado: true, yaRespondido: true }) : err('No hay una selfie para revisar', 409)
  }
  if (b?.accion !== 'ya_abro') return err('Acción inválida')
  const v = await visitaDelCliente(user.id)
  if (!v) return err('No hay una visita esperando', 404)
  return (await clienteYaAbre(v.id, user.id)) ? ok({ detenida: true }) : err('No hay una espera en curso', 409)
}
