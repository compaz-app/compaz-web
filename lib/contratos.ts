// Contrato electrónico del cliente: qué texto se muestra, cuándo hace falta aceptarlo y cómo queda la constancia.
//
// REGLAS (decididas 2026-12-02, ver docs/contratos/):
// 1. El cliente NO ve el contrato hasta pagar. Orden: pagar, ficha, contrato, agendar. Sin aceptarlo no se agenda (la guardia vive en el SERVIDOR).
// 2. Cada versión nueva exige una aceptación nueva. CONTRATO_CLIENTE_VERSION sube SOLO con un cambio de fondo (una errata no la sube).
// 3. Cada aceptación es una fila de `contratos_aceptados` que nunca se edita ni se borra: versión, hash y copia del texto mostrado, anexos, fecha, IP, navegador y sesión.
// 4. Los clientes que ya existían al aplicar la migración tienen contrato_exento = true: los contratos rigen desde ahora.
//
// El texto sale de lib/contratos-texto.ts (generado desde docs/contratos). Los números salen de Ajustes, así el texto nunca contradice al sistema.
import { createHash } from 'node:crypto'
import { createAdminSupabase, createServerSupabase } from '@/lib/supabase-server'
import { decodificarJwt } from '@/lib/mfa'
import { registrarEvento } from '@/lib/eventos'
import { getAjuste } from '@/lib/ajustes'
import { TITULO_CONTRATO_CLIENTE, INTRO_CONTRATO_CLIENTE, SECCIONES_CONTRATO_CLIENTE, TITULO_ACUERDO_COMPITA, INTRO_ACUERDO_COMPITA, SECCIONES_ACUERDO_COMPITA, type SeccionContrato } from '@/lib/contratos-texto'
import { firmaAcuerdoCompita, acuerdoCompitaValido } from '@/lib/links'

/** Súbela SOLO con un cambio de fondo: todos los clientes tendrán que aceptar de nuevo. Mientras lleve "provisional" la pantalla lo avisa. */
export const CONTRATO_CLIENTE_VERSION = '1.1-provisional'
export const CONTRATO_PROVISIONAL = CONTRATO_CLIENTE_VERSION.includes('provisional')

export interface TextoContrato {
  version: string
  provisional: boolean
  titulo: string
  intro: string[]
  secciones: SeccionContrato[]
  /** sha256 del texto exacto que se muestra (con los números ya rellenados). */
  hash: string
}

/** Rellena los números que vienen de Ajustes. Pura. */
export function rellenarContrato(texto: string, valores: { topeUsd?: number; mesesNoContratar?: number; mesesDatosCompita?: number }): string {
  return texto
    .replace(/\{\{TOPE_USD\}\}/g, String(valores.topeUsd ?? ''))
    .replace(/\{\{MESES_NO_CONTRATAR\}\}/g, String(valores.mesesNoContratar ?? ''))
    .replace(/\{\{MESES_DATOS_COMPITA\}\}/g, String(valores.mesesDatosCompita ?? ''))
}

/** El hash de un texto de contrato. Pura. */
export function hashContrato(t: Pick<TextoContrato, 'version' | 'titulo' | 'intro' | 'secciones'>): string {
  return createHash('sha256').update(JSON.stringify({ v: t.version, t: t.titulo, i: t.intro, s: t.secciones })).digest('hex')
}

export async function textoContratoCliente(): Promise<TextoContrato> {
  const [tope, meses] = await Promise.all([getAjuste('contrato_tope_usd'), getAjuste('contrato_meses_no_contratar')])
  const valores = { topeUsd: Number(tope), mesesNoContratar: Number(meses) }
  const r = (s: string) => rellenarContrato(s, valores)
  const base = {
    version: CONTRATO_CLIENTE_VERSION,
    titulo: TITULO_CONTRATO_CLIENTE,
    intro: INTRO_CONTRATO_CLIENTE.map(r),
    secciones: SECCIONES_CONTRATO_CLIENTE.map((s) => ({ titulo: s.titulo, parrafos: s.parrafos.map(r) })),
  }
  return { ...base, provisional: CONTRATO_PROVISIONAL, hash: hashContrato(base) }
}

/** ¿Este cliente tiene que aceptar el contrato? Solo si la columna dice expresamente false (los exentos y las filas sin la columna no). Pura. */
export const contratoRequerido = (u: { contrato_exento?: boolean | null } | null | undefined): boolean => u?.contrato_exento === false

/** ¿Ya aceptó la versión vigente? */
export async function contratoAceptado(usuarioId: string, version: string = CONTRATO_CLIENTE_VERSION): Promise<boolean> {
  const { data } = await createAdminSupabase().from('contratos_aceptados').select('id').eq('persona_tipo', 'cliente').eq('persona_id', usuarioId).eq('version', version).limit(1)
  return (data ?? []).length > 0
}

/** Cuáles de estos clientes ya aceptaron la versión vigente (una sola consulta, para la foto del portal). */
export async function clientesQueAceptaron(ids: string[], version: string = CONTRATO_CLIENTE_VERSION): Promise<Set<string>> {
  if (ids.length === 0) return new Set()
  const { data } = await createAdminSupabase().from('contratos_aceptados').select('persona_id').eq('persona_tipo', 'cliente').eq('version', version).in('persona_id', ids)
  return new Set(((data ?? []) as { persona_id: string }[]).map((x) => x.persona_id))
}

/** Guardia del servidor: null si puede agendar, o el código del motivo. Los exentos y los que ya aceptaron pasan. */
export async function falloDeContrato(usuario: { id?: string; contrato_exento?: boolean | null } | null | undefined, usuarioId: string): Promise<'contrato_pendiente' | null> {
  if (!contratoRequerido(usuario)) return null
  return (await contratoAceptado(usuarioId)) ? null : 'contrato_pendiente'
}

export interface ConstanciaAceptacion { ip: string | null; navegador: string | null; sesion: string | null }

export type ResultadoAceptacion = { ok: true; yaAceptado: boolean } | { ok: false; error: string }

/**
 * Guarda la aceptación. Si ya aceptó esta versión no duplica la fila. Los anexos (datos del cliente y del plan) se copian tal como están en este momento.
 * `versionVista` es la versión que la persona tenía en pantalla: si el contrato cambió mientras lo leía, no se acepta a ciegas.
 */
export async function aceptarContratoCliente(usuarioId: string, versionVista: string, constancia: ConstanciaAceptacion): Promise<ResultadoAceptacion> {
  if (versionVista !== CONTRATO_CLIENTE_VERSION) return { ok: false, error: 'El contrato cambió mientras lo leías. Recarga la página para ver la versión nueva.' }
  const admin = createAdminSupabase()
  const { data: u } = await admin.from('usuarios')
    .select('nombre, email, pais, parentesco, familiar_nombre, familiar_edad, zona, plan, plan_contratado, plan_inicio')
    .eq('id', usuarioId).maybeSingle()
  if (!u) return { ok: false, error: 'No encontramos tu cuenta.' }
  if (await contratoAceptado(usuarioId)) return { ok: true, yaAceptado: true }

  const texto = await textoContratoCliente()
  const { error } = await admin.from('contratos_aceptados').insert({
    persona_tipo: 'cliente',
    persona_id: usuarioId,
    version: texto.version,
    texto_hash: texto.hash,
    texto: { titulo: texto.titulo, intro: texto.intro, secciones: texto.secciones },
    anexos: {
      datos_cliente: { nombre: u.nombre ?? null, email: u.email ?? null, pais: u.pais ?? null, parentesco: u.parentesco ?? null, familiar_nombre: u.familiar_nombre ?? null, familiar_edad: u.familiar_edad ?? null, zona: u.zona ?? null },
      plan: { plan: u.plan ?? null, plan_contratado: u.plan_contratado ?? null, plan_inicio: u.plan_inicio ?? null },
    },
    ip: constancia.ip, navegador: constancia.navegador, sesion: constancia.sesion,
  })
  if (error) { console.error('[aceptarContratoCliente]', error.message); return { ok: false, error: 'No pudimos guardar tu aceptación. Inténtalo de nuevo.' } }
  await registrarEvento({ entidad: 'cliente', entidadId: usuarioId, tipo: 'contrato_aceptado', actor: `cliente:${usuarioId}`, datos: { version: texto.version, hash: texto.hash } })
  return { ok: true, yaAceptado: false }
}

/** El identificador de la sesión actual (el `session_id` que Supabase firma en el token), o null si no se puede leer. */
export async function identificadorDeSesion(): Promise<string | null> {
  try {
    const { data: { session } } = await (await createServerSupabase()).auth.getSession()
    const sid = decodificarJwt((session as { access_token?: string } | null)?.access_token)?.session_id
    return typeof sid === 'string' ? sid : null
  } catch { return null }
}

// ── Acuerdo de vinculación del compita ───────────────────────────────────────────────────────────────────────
// Mismo mecanismo que el contrato del cliente, con estas diferencias (decididas 2026-12-02):
// 1. Se acepta DESPUÉS de que el equipo lo aprueba (verifica), con un enlace firmado que le llega por Telegram, o por correo si aún no conectó Telegram.
// 2. Mientras no lo acepte (versión vigente) no aparece ante las familias ni recibe solicitudes ni se le agendan visitas nuevas.
// 3. Los compitas que ya existían al aplicar la migración tienen acuerdo_exento = true. compitas.acuerdo_version es una copia para filtrar rápido; la constancia legal es la fila de contratos_aceptados.

/** Súbela SOLO con un cambio de fondo: todos los compitas tendrán que aceptar de nuevo. */
export const ACUERDO_COMPITA_VERSION = '1.1-provisional'
export const ACUERDO_COMPITA_PROVISIONAL = ACUERDO_COMPITA_VERSION.includes('provisional')
/** Cuánto vale el enlace que se le manda al compita. Cuando vence, el equipo le manda otro desde Más, Contratos. */
export const VIGENCIA_ENLACE_ACUERDO_DIAS = 7

type FilaAcuerdo = { acuerdo_exento?: boolean | null; acuerdo_version?: string | null }
/** ¿Este compita tiene que aceptar el acuerdo? Solo si la columna dice expresamente false. Pura. */
export const acuerdoRequerido = (c: FilaAcuerdo | null | undefined): boolean => c?.acuerdo_exento === false
/** ¿Está al día? No le toca, o ya aceptó la versión vigente. Pura. */
export const acuerdoAlDia = (c: FilaAcuerdo | null | undefined): boolean => !acuerdoRequerido(c) || c?.acuerdo_version === ACUERDO_COMPITA_VERSION

export async function textoAcuerdoCompita(): Promise<TextoContrato> {
  const [mesesNo, mesesDatos] = await Promise.all([getAjuste('contrato_meses_no_contratar'), getAjuste('contrato_meses_datos_compita')])
  const valores = { mesesNoContratar: Number(mesesNo), mesesDatosCompita: Number(mesesDatos) }
  const r = (s: string) => rellenarContrato(s, valores)
  const base = {
    version: ACUERDO_COMPITA_VERSION,
    titulo: TITULO_ACUERDO_COMPITA,
    intro: INTRO_ACUERDO_COMPITA.map(r),
    secciones: SECCIONES_ACUERDO_COMPITA.map((s) => ({ titulo: s.titulo, parrafos: s.parrafos.map(r) })),
  }
  return { ...base, provisional: ACUERDO_COMPITA_PROVISIONAL, hash: hashContrato(base) }
}

/** El token del enlace: id del compita, vencimiento y firma. No guarda nada en la base: se valida con la firma. */
export function tokenAcuerdoCompita(compitaId: string, ahoraMs: number = Date.now()): string {
  const vence = ahoraMs + VIGENCIA_ENLACE_ACUERDO_DIAS * 86_400_000
  return `${compitaId}.${vence}.${firmaAcuerdoCompita(compitaId, vence)}`
}
/** El compita al que pertenece el token, o null si está mal formado, vencido o la firma no coincide. */
export function leerTokenAcuerdoCompita(token: unknown, ahoraMs: number = Date.now()): string | null {
  if (typeof token !== 'string') return null
  const [id, vence, sig] = token.split('.')
  const v = Number(vence)
  if (!id || !sig || !Number.isFinite(v) || v < ahoraMs) return null
  return acuerdoCompitaValido(id, v, sig) ? id : null
}
export const enlaceAcuerdoCompita = (compitaId: string, base: string): string => `${base}/acuerdo?t=${encodeURIComponent(tokenAcuerdoCompita(compitaId))}`

export async function acuerdoCompitaAceptado(compitaId: string, version: string = ACUERDO_COMPITA_VERSION): Promise<boolean> {
  const { data } = await createAdminSupabase().from('contratos_aceptados').select('id').eq('persona_tipo', 'compita').eq('persona_id', compitaId).eq('version', version).limit(1)
  return (data ?? []).length > 0
}

/** Guarda la aceptación del compita (mismas garantías que la del cliente) y marca su versión aceptada en compitas. */
export async function aceptarAcuerdoCompita(compitaId: string, versionVista: string, constancia: ConstanciaAceptacion): Promise<ResultadoAceptacion> {
  if (versionVista !== ACUERDO_COMPITA_VERSION) return { ok: false, error: 'El acuerdo cambió mientras lo leías. Recarga la página para ver la versión nueva.' }
  const admin = createAdminSupabase()
  const { data: c } = await admin.from('compitas').select('nombre, email, zona, codigo').eq('id', compitaId).maybeSingle()
  if (!c) return { ok: false, error: 'No encontramos tu perfil.' }
  if (await acuerdoCompitaAceptado(compitaId)) {
    await admin.from('compitas').update({ acuerdo_version: ACUERDO_COMPITA_VERSION }).eq('id', compitaId)
    return { ok: true, yaAceptado: true }
  }
  const texto = await textoAcuerdoCompita()
  const { error } = await admin.from('contratos_aceptados').insert({
    persona_tipo: 'compita', persona_id: compitaId, version: texto.version, texto_hash: texto.hash,
    texto: { titulo: texto.titulo, intro: texto.intro, secciones: texto.secciones },
    // Anexo de Condiciones: el sistema todavía no guarda una tarifa por compita, así que queda sin dato.
    anexos: { datos_compita: { nombre: c.nombre ?? null, email: c.email ?? null, zona: c.zona ?? null, codigo: c.codigo ?? null }, condiciones: { tarifa_hora_usd: null } },
    ip: constancia.ip, navegador: constancia.navegador, sesion: constancia.sesion,
  })
  if (error) { console.error('[aceptarAcuerdoCompita]', error.message); return { ok: false, error: 'No pudimos guardar tu aceptación. Inténtalo de nuevo.' } }
  const { error: eVersion } = await admin.from('compitas').update({ acuerdo_version: texto.version }).eq('id', compitaId)
  if (eVersion) console.error('[aceptarAcuerdoCompita] no se pudo marcar la versión:', eVersion.message)
  await registrarEvento({ entidad: 'compita', entidadId: compitaId, tipo: 'contrato_aceptado', actor: `compita:${compitaId}`, datos: { version: texto.version, hash: texto.hash } })
  return { ok: true, yaAceptado: false }
}

/** El compita al que da paso un enlace del acuerdo (firma y vencimiento válidos, y no bloqueado), o null. */
export async function compitaParaAcuerdo(token: unknown): Promise<{ id: string; exento: boolean | null } | null> {
  const id = leerTokenAcuerdoCompita(token)
  if (!id) return null
  const { data } = await createAdminSupabase().from('compitas').select('id, estado, acuerdo_exento').eq('id', id).maybeSingle()
  if (!data || data.estado === 'bloqueado') return null
  return { id: data.id as string, exento: (data.acuerdo_exento as boolean | null) ?? null }
}

/** ¿A este cliente le toca aceptar el contrato? (lee su cuenta) */
export async function clienteDebeAceptar(usuarioId: string): Promise<boolean> {
  const { data } = await createAdminSupabase().from('usuarios').select('contrato_exento').eq('id', usuarioId).maybeSingle()
  return contratoRequerido(data)
}
