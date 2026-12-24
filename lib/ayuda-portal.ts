// Botón «Ayuda» del portal (servidor): el cliente le escribe al equipo, el mensaje cae en la Bandeja y la respuesta vuelve al portal, a la campana y al correo.
// El texto se guarda solo en `mensajes_ayuda`; la tarea (admin_flags) y los avisos nunca lo copian. El compita nunca ve estos mensajes.
import { createAdminSupabase } from '@/lib/supabase-server'
import { alertaAdmin } from '@/lib/alertas-admin'
import { registrarEvento } from '@/lib/eventos'
import { notificar } from '@/lib/avisos'
import { detectarContacto } from '@/lib/detectar-contacto'
import { resolverFlag } from '@/lib/acciones-equipo'
import { explicarEspera, type Espera } from '@/lib/esperas'
import { esc } from '@/lib/html'
import { MAX_RESPUESTA_DUDA } from '@/lib/responder-duda-tipos'
import { MAX_AYUDA_HORA, MAX_TEXTO_AYUDA, TEMAS_AYUDA, esTemaAyuda, type MensajeAyuda, type TemaAyuda } from '@/lib/ayuda-portal-tipos'
import type { Actor } from '@/lib/permisos'

export const TIPO_TAREA_AYUDA = 'ayuda_portal'
const HORA_MS = 3_600_000

type Fila = { id: string; tema: TemaAyuda; autor: 'cliente' | 'equipo'; texto: string; creado_en: string; flag_id: string }
export type ResultadoAyuda = { ok: true; agregado: boolean } | { ok: false; status: number; error: string } | { ok: false; espera: Espera }

/** Tareas de ayuda abiertas del cliente (una por tema). */
async function tareasAbiertas(usuarioId: string): Promise<Set<string>> {
  const { data, error } = await createAdminSupabase().from('admin_flags').select('id').eq('tipo', TIPO_TAREA_AYUDA).eq('entidad_id', usuarioId).eq('resuelto', false)
  if (error) throw new Error(`ayuda: no se pudieron leer las tareas: ${error.message}`)
  return new Set(((data ?? []) as { id: string }[]).map((f) => f.id))
}

/** Los mensajes del cliente con el equipo, del más viejo al más nuevo. `abierto`: el equipo todavía lo está revisando. */
export async function mensajesDeAyuda(usuarioId: string, limite = 30): Promise<MensajeAyuda[]> {
  const [{ data, error }, abiertas] = await Promise.all([
    createAdminSupabase().from('mensajes_ayuda').select('id, tema, autor, texto, creado_en, flag_id').eq('usuario_id', usuarioId).order('creado_en', { ascending: false }).limit(limite),
    tareasAbiertas(usuarioId),
  ])
  if (error) throw new Error(`ayuda: no se pudieron leer los mensajes: ${error.message}`)
  return ((data ?? []) as Fila[]).reverse().map(({ flag_id, ...m }) => ({ ...m, abierto: abiertas.has(flag_id) }))
}

export async function enviarMensajeAyuda(c: { id: string; nombre: string }, temaCrudo: unknown, textoCrudo: unknown, ahora: Date = new Date()): Promise<ResultadoAyuda> {
  if (!esTemaAyuda(temaCrudo)) return { ok: false, status: 400, error: 'Elige en qué te ayudamos' }
  const tema = temaCrudo
  const texto = typeof textoCrudo === 'string' ? textoCrudo.trim() : ''
  if (!texto) return { ok: false, status: 400, error: 'Cuéntanos qué pasó' }
  if (texto.length > MAX_TEXTO_AYUDA) return { ok: false, status: 400, error: `El mensaje es muy largo (máximo ${MAX_TEXTO_AYUDA} caracteres)` }

  const admin = createAdminSupabase()
  const { data: recientes, error: eRec } = await admin.from('mensajes_ayuda').select('creado_en').eq('usuario_id', c.id).eq('autor', 'cliente')
    .gte('creado_en', new Date(ahora.getTime() - HORA_MS).toISOString()).order('creado_en', { ascending: true })
  if (eRec) throw new Error(`ayuda: no se pudo comprobar el límite: ${eRec.message}`)
  const previos = (recientes ?? []) as { creado_en: string }[]
  if (previos.length >= MAX_AYUDA_HORA) return { ok: false, espera: explicarEspera('ayuda_mensajes', { desde: previos[previos.length - MAX_AYUDA_HORA].creado_en, duracionMs: HORA_MS, usados: previos.length, ahora }) }

  // Una tarea abierta por tema: lo que agregue el cliente se suma a la misma.
  const abiertas = await tareasAbiertas(c.id)
  const { data: delTema, error: eTema } = await admin.from('mensajes_ayuda').select('flag_id').eq('usuario_id', c.id).eq('tema', tema).order('creado_en', { ascending: false }).limit(1).maybeSingle()
  if (eTema) throw new Error(`ayuda: no se pudo buscar el tema: ${eTema.message}`)
  const previa = (delTema as { flag_id: string } | null)?.flag_id
  const agregado = !!previa && abiertas.has(previa)
  let flagId = agregado ? previa! : ''
  const urgente = tema === 'visita'
  if (!agregado) {
    const { data, error } = await admin.from('admin_flags').insert({
      entidad_tipo: 'cliente', entidad_id: c.id, entidad_nombre: c.nombre || 'Cliente', nota: `Escribió desde su portal: ${TEMAS_AYUDA[tema]}.`,
      reportado_por: 'portal del cliente', resuelto: false, tipo: TIPO_TAREA_AYUDA, prioridad: urgente ? 1 : 2,
    }).select('id').single()
    if (error || !data) throw new Error(`ayuda: no se pudo abrir la tarea: ${error?.message ?? 'sin datos'}`)
    flagId = String((data as { id: string }).id)
  }
  const { error } = await admin.from('mensajes_ayuda').insert({ usuario_id: c.id, tema, autor: 'cliente', texto, flag_id: flagId })
  if (error) {
    if (!agregado) await admin.from('admin_flags').delete().eq('id', flagId) // sin mensaje, la tarea no sirve
    throw new Error(`ayuda: no se pudo guardar el mensaje: ${error.message}`)
  }

  await registrarEvento({ entidad: 'cliente', entidadId: c.id, tipo: 'ayuda_portal', actor: `cliente:${c.id}`, datos: { tema, agregado } })
  // Sin el texto: puede traer datos de salud y Telegram no es el lugar. Un problema con una visita suena siempre (puede ser seguridad); lo demás espera en la Bandeja.
  await alertaAdmin(urgente ? 'urgente' : 'actividad', `🙋 <b>${esc(c.nombre || 'Un cliente')} ${agregado ? 'agregó detalles a su mensaje' : 'escribió desde su portal'}</b>\n\n${esc(TEMAS_AYUDA[tema])}. Léelo y respóndele en la Bandeja del panel.`,
    { categoria: TIPO_TAREA_AYUDA, sinTarea: true, critica: urgente && !agregado, entidad: { tipo: 'cliente', id: c.id, nombre: c.nombre || 'Cliente' } })
  return { ok: true, agregado }
}

/** Lo que escribió el cliente en cada tarea, para mostrarlo en la Bandeja. */
export async function textosDeTareasAyuda(flagIds: string[]): Promise<Map<string, string>> {
  const m = new Map<string, string>()
  if (!flagIds.length) return m
  const { data, error } = await createAdminSupabase().from('mensajes_ayuda').select('flag_id, texto, creado_en').in('flag_id', flagIds).eq('autor', 'cliente').order('creado_en', { ascending: true })
  if (error) { console.error('[ayuda-portal] textos de la bandeja:', error.message); return m }
  for (const f of (data ?? []) as { flag_id: string; texto: string }[]) m.set(f.flag_id, m.has(f.flag_id) ? `${m.get(f.flag_id)}\n\n${f.texto}` : f.texto)
  return m
}

/** El equipo responde desde la Bandeja: queda en el portal, suena en la campana, sale el correo y la tarea se cierra. */
export async function responderAyudaDeTarea(actor: Actor, flagId: string, textoCrudo: unknown): Promise<{ ok: true; correo: boolean } | { ok: false; status: number; error: string }> {
  const texto = typeof textoCrudo === 'string' ? textoCrudo.trim() : ''
  if (!texto) return { ok: false, status: 400, error: 'Escribe la respuesta para el cliente' }
  if (texto.length > MAX_RESPUESTA_DUDA) return { ok: false, status: 400, error: `La respuesta es muy larga (máximo ${MAX_RESPUESTA_DUDA} caracteres)` }
  if (detectarContacto(texto).detectado) return { ok: false, status: 400, error: 'No incluyas teléfonos, correos ni enlaces de contacto: el sistema no los pasa. Quítalos y vuelve a enviar.' }

  const admin = createAdminSupabase()
  const { data } = await admin.from('admin_flags').select('id, tipo, entidad_id, resuelto').eq('id', flagId).maybeSingle()
  const f = data as { id: string; tipo: string | null; entidad_id: string; resuelto: boolean } | null
  if (!f || f.tipo !== TIPO_TAREA_AYUDA) return { ok: false, status: 404, error: 'No encontramos ese mensaje' }
  if (f.resuelto) return { ok: false, status: 409, error: 'Ese mensaje ya estaba respondido' }
  const { data: m } = await admin.from('mensajes_ayuda').select('tema').eq('flag_id', flagId).limit(1).maybeSingle()
  const tema = (m as { tema: TemaAyuda } | null)?.tema
  if (!tema) return { ok: false, status: 404, error: 'No encontramos ese mensaje' }

  const { data: nuevo, error } = await admin.from('mensajes_ayuda').insert({ usuario_id: f.entidad_id, tema, autor: 'equipo', texto, flag_id: flagId }).select('id').single()
  if (error || !nuevo) { console.error('[ayuda-portal] responder:', error?.message); return { ok: false, status: 500, error: 'No se pudo guardar la respuesta. Inténtalo de nuevo.' } }
  const id = String((nuevo as { id: string }).id)
  // Se cierra antes de avisar: un segundo clic ya encuentra la tarea cerrada y no repite la respuesta.
  await resolverFlag(flagId, actor.correo)
  const aviso = await notificar({ plantilla: 'ayuda_respondida_cliente', canal: 'correo', destinatario: { tipo: 'cliente', id: f.entidad_id }, variables: { usuarioId: f.entidad_id }, entidad: 'cliente', entidadId: f.entidad_id, claveUnica: `ayuda_respondida:${id}` })
  await registrarEvento({ entidad: 'cliente', entidadId: f.entidad_id, tipo: 'ayuda_portal', actor: `admin:${actor.correo}`, datos: { tema, resultado: 'respondida' } })
  return { ok: true, correo: aviso.ok }
}
