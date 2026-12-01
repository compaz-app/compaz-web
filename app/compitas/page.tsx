import { requireAuth, getUsuario, getClienteActivo } from '@/lib/auth'
import { compitasBloqueadosPara } from '@/lib/bloqueos-compita'
import { compitasPausadosPorContacto } from '@/lib/pausas'
import { redirect } from 'next/navigation'
import CompitasMarketplace from './CompitasMarketplace'
import { createAdminSupabase } from '@/lib/supabase-server'
import { compitasEnPausa } from '@/lib/cancelaciones'
import { mostrarDemos } from '@/lib/compitas'
import type { Compita } from '@/types'
import { Suspense } from 'react'

export default async function CompitasPage() {
  await requireAuth()
  if (!(await getClienteActivo())) redirect('/login?error=bloqueado')
  const usuario = await getUsuario()

  const supabase = createAdminSupabase()
  const { data: compitasRaw } = await supabase
    .from('compitas')
    .select('id, nombre, zona, estado, verificado, es_demo, foto_url, descripcion, servicios, youtube_url, visitas_realizadas, rating_promedio, total_ratings, horarios_disponibles, created_at')
    .eq('estado', 'activo')
    .eq('verificado', true)
    .or('telegram_chat_id.not.is.null,es_demo.eq.true') // reales con Telegram, más las demos (mismo criterio que getCompitasActivas)
    .order('visitas_realizadas', { ascending: false }) as { data: Compita[] | null }

  // Un compita en pausa por cancelaciones tardías no se ofrece: así el cliente no elige a alguien que no puede recibirlo.
  // Los perfiles de demostración solo se enseñan si el ajuste «Mostrar a los clientes los perfiles de demostración» está encendido (apagado por defecto).
  const demos = await mostrarDemos()
  const compitasReales = (compitasRaw ?? []).filter((c) => !c.es_demo || demos)
  const enPausa = await compitasEnPausa(compitasReales.map((c) => c.id))
  const pausadosContacto = await compitasPausadosPorContacto(compitasReales.map((c) => c.id))
  const noVuelven = usuario ? await compitasBloqueadosPara(usuario.id) : new Set<string>()
  const visibles = compitasReales.filter((c) => !enPausa.has(c.id) && !noVuelven.has(c.id) && !pausadosContacto.has(c.id))

  // Calcular tasa de aceptación por compita
  const compitaIds = visibles.map((c) => c.id)
  const { data: statsRaw } = compitaIds.length > 0
    ? await supabase
        .from('solicitudes')
        .select('compita_id, estado')
        .in('compita_id', compitaIds)
        .in('estado', ['aceptada', 'rechazada', 'completada', 'contratada'])
    : { data: [] }

  type StatRow = { compita_id: string; estado: string }
  const statsMap = new Map<string, { aceptadas: number; rechazadas: number }>()
  for (const row of (statsRaw ?? []) as StatRow[]) {
    const entry = statsMap.get(row.compita_id) ?? { aceptadas: 0, rechazadas: 0 }
    if (row.estado === 'aceptada' || row.estado === 'completada' || row.estado === 'contratada') {
      entry.aceptadas++
    } else if (row.estado === 'rechazada') {
      entry.rechazadas++
    }
    statsMap.set(row.compita_id, entry)
  }

  const compitas: Compita[] = visibles.map((c) => {
    const s = statsMap.get(c.id)
    const total = (s?.aceptadas ?? 0) + (s?.rechazadas ?? 0)
    return {
      ...c,
      total_solicitudes: total,
      tasa_aceptacion: total >= 3 ? Math.round((s!.aceptadas / total) * 100) : null,
    }
  })

  const { isAdminEmail } = await import('@/lib/auth')
  const esAdmin = isAdminEmail(usuario?.email ?? '')

  return (
    <Suspense>
    <CompitasMarketplace
      compitas={compitas ?? []}
      usuarioNombre={usuario?.nombre ?? ''}
      usuarioEmail={usuario?.email ?? ''}
backHref={esAdmin ? '/panel?sec=personas' : '/dashboard'}
      backLabel={esAdmin ? '← Panel admin' : '← Mi portal'}
    />
    </Suspense>
  )
}
