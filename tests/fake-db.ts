/* eslint-disable */
// BD en memoria que imita el subconjunto de supabase-js/PostgREST que usa Compaz.
// Semántica fiel donde importa: neq/lt/gt excluyen NULL, .single() exige 1 fila, índices únicos parciales.
import { randomUUID } from 'crypto'

type Row = Record<string, any>
const nowIso = () => new Date().toISOString()

// FK: tabla → { tablaRelacionada: columna FK }
// Relaciones inversas (una fila tiene VARIAS en otra tabla): tabla → { tablaRelacionada: columna FK de ESA tabla que apunta a esta }
const REV: Record<string, Record<string, string>> = {
  visitas: { mensajes: 'visit_id', reportes_visita: 'visita_id' },
}
const REL: Record<string, Record<string, string>> = {
  visitas: { usuarios: 'usuario_id', compitas: 'compita_id' },
  solicitudes: { usuarios: 'cliente_id', compitas: 'compita_id' },
  usuarios: { compitas: 'compita_id' },
  mensajes: { visitas: 'visit_id' },
  pagos_plan: { usuarios: 'usuario_id' },
  resenas: { compitas: 'compita_id', usuarios: 'cliente_id' },
}
const REL_INVERSA: Record<string, Record<string, string>> = {}

const DEFAULTS: Record<string, () => Row> = {
  compita_verificacion: () => ({ redes: {}, referencias: [], creado_en: nowIso() }),
  compitas: () => ({ id: randomUUID(), codigo: null, es_demo: false, cmc_permite: null, cmc_estado: null, cmc_actualizado_en: null, cmc_bienvenida_enviada_en: null, estado: 'activo', verificado: false, visitas_realizadas: 0, total_ratings: 0, rating_promedio: null, telegram_chat_id: null, email: null, foto_url: null, youtube_url: null, servicios: [], horarios_disponibles: [], created_at: nowIso() }),
  usuarios: () => ({ plan: null, plan_contratado: null, plan_inicio: null, compita_id: null, familiar_nombre: null, familiar_edad: null, familiar_condicion: null, familiar_notas: null, zona: null, created_at: nowIso() }),
  contratos_aceptados: () => ({ persona_tipo: 'cliente', persona_id: null, version: '', texto_hash: '', texto: {}, anexos: {}, aceptado_en: nowIso(), ip: null, navegador: null, sesion: null }),
  visitas: () => ({ id: randomUUID(), estado: 'programada', fecha_programada: null, hora_inicio_programada: null, hora_fin_programada: null, inicio: null, fin: null, room_url: null, rating_cliente: null, comentario_cliente: null, created_at: nowIso() }),
  mensajes: () => ({ id: randomUUID(), tipo: 'texto', created_at: nowIso() }),
  solicitudes: () => ({ id: randomUUID(), estado: 'pendiente', token_respuesta: randomUUID(), recordatorio_enviado: false, seguimiento_enviado: false, seguimiento2_enviado: false, confirmacion_llamada_enviada: false, confirmacion_cliente: null, confirmacion_compita: null, reagendado_slots: [], slots_propuestos: [], slot_confirmado: null, room_url: null, respondido_at: null, sobre_cliente: null, franja_horaria: null, created_at: nowIso() }),
  reportes_visita: () => ({ id: randomUUID(), created_at: nowIso(), resumen_ia: null }),
  telegram_estados: () => ({ registro_pendiente: false, pendiente_accion: null, pendiente_expira: null, updated_at: nowIso() }),
  compita_edit_tokens: () => ({ id: randomUUID(), usado: false, created_at: nowIso() }),
  llegada_tokens: () => ({ usado: false, created_at: nowIso() }),
  reenvio_documento_tokens: () => ({ usado: false, created_at: nowIso() }),
  onboarding_tokens: () => ({ id: randomUUID(), usado: false, created_at: nowIso() }),
  action_tokens: () => ({ id: randomUUID(), usado: false, created_at: nowIso() }),
  bloqueos_compita_cliente: () => ({ id: randomUUID(), activo: true, levantado_por: null, levantado_en: null, creado_en: nowIso() }),
  reportes_compita: () => ({ id: randomUUID(), no_volver: false, llamar: false, llamada_en: null, llamada_por: null, resultado: null, escalado_en: null, creado_en: nowIso() }),
  pausas_contacto: () => ({ id: randomUUID(), activa: true, reincidente: false, decision: null, decidida_por: null, decidida_en: null, creada_en: nowIso() }),
  actividad_admin: () => ({ id: randomUUID(), creado_en: nowIso(), categoria: null, entidad_tipo: null, entidad_id: null, entidad_nombre: null }),
  cambios_lugar: () => ({ id: randomUUID(), estado: 'pendiente', respondido_en: null, escalado_en: null, creado_en: nowIso() }),
  reservas_horario: () => ({ id: randomUUID(), estado: 'reservada', solicitud_id: null, resuelta_en: null, creada_en: nowIso() }),
  solicitudes_pago: () => ({ id: randomUUID(), estado: 'pendiente', pago_id: null, resuelta_at: null, created_at: nowIso() }),
  pagos_plan: () => ({ id: randomUUID(), estado: 'activo', horas: null, referencia: null, created_at: nowIso() }),
  admin_flags: () => ({ id: randomUUID(), resuelto: false, created_at: nowIso() }),
  resenas: () => ({ id: randomUUID(), publicada: false, created_at: nowIso() }),
  web_vitals: () => ({ id: randomUUID(), creado_en: nowIso() }),
  novedades_cliente: () => ({ id: randomUUID(), ruta: '/portal', entidad: null, entidad_id: null, creada_en: nowIso(), vista_en: null, actuada_en: null }),
  eventos: () => ({ id: randomUUID(), modulo: 'operacion', actor: 'sistema', datos: {}, creado_en: nowIso() }),
  admin_emails: () => ({}),
  equipo: () => ({ id: randomUUID(), activo: true, permisos: {}, creado_en: nowIso(), actualizado_en: nowIso() }),
  equipo_historial: () => ({ hecho_en: nowIso() }),
  notas_persona: () => ({ id: randomUUID(), creado_en: nowIso() }),
  ajustes: () => ({ vigente_desde: nowIso(), actualizado_por: 'sistema', actualizado_en: nowIso() }),
  ajustes_historial: () => ({ cambiado_en: nowIso(), vigente_desde: nowIso() }),
  cancelaciones: () => ({ id: randomUUID(), horas_de_aviso: null, tardia: false, motivo: null, justificada: false, justificada_por: null, justificada_en: null, visita_id: null, solicitud_id: null, cuenta_como_usada: false, visita_creada_en: null, creado_en: nowIso() }),
  fotos_privadas: () => ({ id: randomUUID(), visita_id: null, solicitud_id: null, usuario_id: null, borrada_en: null, creado_en: nowIso() }),
  avisos: () => ({ id: randomUUID(), estado: 'pendiente', intentos: 0, variables: {}, error: null, accion_en: null, plazo_accion_hasta: null, ultimo_intento_en: null, respaldo_de: null, entidad: null, entidad_id: null, paso: null, programado_para: nowIso(), creado_en: nowIso() }),
  cmc_sincronizaciones: () => ({ id: randomUUID(), recibida_en: nowIso(), motivo: null, resumen: {}, cambios: [] }),
  postulaciones: () => ({ id: randomUUID(), clasificacion: 'nueva', resolucion: null, airtable_id: null, airtable_estado: 'pendiente', utm_source: null, utm_medium: null, utm_campaign: null, recibida_en: nowIso() }),
}

const PK: Record<string, string> = { telegram_estados: 'chat_id', ajustes: 'clave', admin_emails: 'email' }

function dupError(msg: string) { return { code: '23505', message: `duplicate key value violates unique constraint "${msg}"` } }

export const OTPS = new Map<string, { id: string; email: string; usado: boolean; codigo?: string }>()

export class FakeDB {
  tables: Record<string, Row[]> = {}
  /** El token de la sesión simulada (para las pruebas del segundo factor, que leen `aal` y `amr` de él). */
  tokenSesion: string | null = null
  /** Inyección de fallos: { 'visitas:update': 1 } hace fallar las próximas N operaciones. */
  fail: Record<string, number> = {}
  /** Funciones de Postgres simuladas para rpc(): cada test registra las que necesita. */
  rpcs: Record<string, (args: any) => { data: any; error: any } | Promise<{ data: any; error: any }>> = {}
  /** Llamadas recibidas por rpc(), en orden. */
  rpcLlamadas: { fn: string; args: any }[] = []
  /** Almacenamiento simulado: clave `bucket/ruta`. */
  objetos = new Map<string, { bytes: number; contentType?: string }>()
  constructor() { this.reset() }
  reset() {
    this.tokenSesion = null
    this.tables = {}
    for (const t of Object.keys(DEFAULTS)) this.tables[t] = []
    this.fail = {}
    // registrar_evento existe en la base real; aquí guarda el evento en memoria.
    this.rpcs = {
      guardar_ajuste: (a: any) => {
        const previo = this.tables.ajustes.find((x) => x.clave === a.p_clave)
        this.tables.ajustes_historial.push({ ...DEFAULTS.ajustes_historial(), clave: a.p_clave, valor_anterior: previo ? previo.valor : a.p_anterior, valor_nuevo: a.p_valor, cambiado_por: a.p_actor })
        const fila = { ...DEFAULTS.ajustes(), clave: a.p_clave, valor: a.p_valor, actualizado_por: a.p_actor }
        if (previo) Object.assign(previo, fila); else this.tables.ajustes.push(fila)
        return { data: null, error: null }
      },
      registrar_evento: (a: any) => {
        const r = { ...DEFAULTS.eventos(), entidad: a.p_entidad, entidad_id: a.p_entidad_id, tipo: a.p_tipo, actor: a.p_actor, datos: a.p_datos }
        this.tables.eventos.push(r)
        return { data: this.tables.eventos.length, error: null }
      },
    }
    this.rpcLlamadas = []
    this.objetos = new Map()
  }
  rows(t: string): Row[] { return this.tables[t] }
  seed(t: string, row: Row): Row {
    const r = { ...DEFAULTS[t](), ...row }
    this.tables[t].push(r)
    return r
  }
  shouldFail(t: string, op: string) {
    const k = `${t}:${op}`
    if (this.fail[k] > 0) { this.fail[k]--; return true }
    return false
  }
  checkUnique(t: string, row: Row, ignoreRow?: Row): any | null {
    const others = this.tables[t].filter((r) => r !== ignoreRow)
    if (PK[t] && others.some((r) => r[PK[t]] === row[PK[t]])) return dupError(`${t}_pkey`)
    if (t !== 'telegram_estados' && row.id && others.some((r) => r.id === row.id)) return dupError(`${t}_pkey`)
    if (t === 'compitas' && row.telegram_chat_id && others.some((r) => r.telegram_chat_id === row.telegram_chat_id)) return dupError('compitas_telegram_chat_id_key')
    if (t === 'compitas' && row.codigo && others.some((r) => r.codigo === row.codigo)) return dupError('compitas_codigo_key')
    if (t === 'compita_verificacion' && row.cedula && others.some((r) => r.cedula === row.cedula)) return dupError('compita_verificacion_cedula_uq')
    if (t === 'usuarios' && row.email && others.some((r) => r.email === row.email)) return dupError('usuarios_email_key')
    // Índices de la migración 20261009
    if (t === 'visitas' && ['confirmando_inicio', 'en_curso'].includes(row.estado) && others.some((r) => r.compita_id === row.compita_id && ['confirmando_inicio', 'en_curso'].includes(r.estado))) return dupError('visitas_una_en_curso_por_compita')
    if (t === 'visitas' && ['pre_visita', 'programada', 'confirmando_inicio', 'en_curso'].includes(row.estado) && others.some((r) => r.usuario_id === row.usuario_id && ['pre_visita', 'programada', 'confirmando_inicio', 'en_curso'].includes(r.estado))) return dupError('visitas_una_activa_por_cliente')
    if (t === 'solicitudes' && row.estado === 'pendiente' && others.some((r) => r.cliente_id === row.cliente_id && r.compita_id === row.compita_id && r.estado === 'pendiente')) return dupError('solicitudes_una_pendiente_por_par')
    if (t === 'bloqueos_compita_cliente' && row.activo && others.some((r) => r.activo && r.compita_id === row.compita_id && r.usuario_id === row.usuario_id)) return dupError('bloqueos_cc_par_activo')
    if (t === 'pausas_contacto' && row.activa && others.some((r) => r.activa && r.rol === row.rol && r.persona_id === row.persona_id)) return dupError('pausas_contacto_una_activa')
    if (t === 'cambios_lugar' && row.estado === 'pendiente' && others.some((r) => r.estado === 'pendiente' && r.visita_id === row.visita_id)) return dupError('cambios_lugar_uno_pendiente')
    // Índices de la migración 20261109f (reservas de horario)
    const viva = (r: Row) => ['reservada', 'confirmada'].includes(r.estado)
    if (t === 'reservas_horario' && viva(row) && others.some((r) => viva(r) && r.compita_id === row.compita_id && r.inicio === row.inicio)) return dupError('reservas_horario_hora_unica')
    if (t === 'reservas_horario' && viva(row) && row.solicitud_id && others.some((r) => viva(r) && r.solicitud_id === row.solicitud_id)) return dupError('reservas_horario_una_por_solicitud')
    if (t === 'avisos' && row.clave_unica && others.some((r) => r.clave_unica === row.clave_unica)) return dupError('avisos_clave_unica_key')
    if (t === 'novedades_cliente' && row.clave_unica && others.some((r) => r.clave_unica === row.clave_unica)) return dupError('novedades_cliente_clave_unica_key')
    if (t === 'reportes_visita' && others.some((r) => r.visita_id === row.visita_id)) return dupError('reportes_visita_unico_por_visita')
    for (const col of ['token']) if ((t === 'compita_edit_tokens' || t === 'onboarding_tokens' || t === 'action_tokens') && others.some((r) => r[col] === row[col])) return dupError(`${t}_token_key`)
    return null
  }
}

// ── Parser del string de select ────────────────────────────────────────────────
type SelItem = { kind: 'col'; name: string } | { kind: 'star' } | { kind: 'embed'; key: string; table: string; sub: string }
function splitTop(s: string): string[] {
  const out: string[] = []; let depth = 0; let cur = ''
  for (const ch of s) {
    if (ch === '(') depth++
    if (ch === ')') depth--
    if (ch === ',' && depth === 0) { out.push(cur); cur = '' } else cur += ch
  }
  if (cur.trim()) out.push(cur)
  return out.map((x) => x.trim()).filter(Boolean)
}
function parseSelect(sel: string): SelItem[] {
  return splitTop(sel).map((part) => {
    if (part === '*') return { kind: 'star' } as SelItem
    const m = part.match(/^(?:(\w+):)?(\w+)(?:!\w+)?\s*\(([\s\S]*)\)$/)
    if (m) return { kind: 'embed', key: m[1] ?? m[2], table: m[2], sub: m[3] } as SelItem
    return { kind: 'col', name: part } as SelItem
  })
}

function like(value: any, pattern: string, ci = false): boolean {
  if (value === null || value === undefined) return false
  let v = String(value), p = pattern
  if (ci) { v = v.toLowerCase(); p = p.toLowerCase() }
  // soporta % y escapes \% \_ (escLike)
  let re = ''
  for (let i = 0; i < p.length; i++) {
    const c = p[i]
    if (c === '\\' && i + 1 < p.length) { re += p[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); continue }
    if (c === '%' || c === '*') re += '.*'
    else if (c === '_') re += '.'
    else re += c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${re}$`, 's').test(v)
}

function cmp(a: any, b: any): number { return a < b ? -1 : a > b ? 1 : 0 }

function parseVal(op: string, raw: string): any {
  if (op === 'is') return raw === 'null' ? null : raw === 'true' ? true : raw === 'false' ? false : raw
  if (raw === 'true') return true
  if (raw === 'false') return false
  if (raw === 'null') return null
  return raw
}

function predicate(col: string, op: string, val: any): (r: Row) => boolean {
  const g = (r: Row) => r[col]
  switch (op) {
    case 'eq': return (r) => g(r) !== null && g(r) !== undefined && String(g(r)) === String(val)
    case 'neq': return (r) => g(r) !== null && g(r) !== undefined && String(g(r)) !== String(val) // SQL: NULL <> x es NULL → excluido
    case 'is': return (r) => (val === null ? g(r) === null || g(r) === undefined : g(r) === val)
    case 'gt': return (r) => g(r) != null && cmp(g(r), val) > 0
    case 'gte': return (r) => g(r) != null && cmp(g(r), val) >= 0
    case 'lt': return (r) => g(r) != null && cmp(g(r), val) < 0
    case 'lte': return (r) => g(r) != null && cmp(g(r), val) <= 0
    case 'like': return (r) => like(g(r), String(val))
    case 'ilike': return (r) => like(g(r), String(val), true)
    case 'in': return (r) => (val as any[]).map(String).includes(String(g(r)))
    default: throw new Error(`Operador no soportado en el fake: ${op}`)
  }
}

class Query {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select'
  private preds: Array<(r: Row) => boolean> = []
  private payload: any
  private selStr = '*'
  private wantReturn = false
  private count: 'exact' | null = null
  private head = false
  private orders: Array<{ col: string; asc: boolean }> = []
  private lim: number | null = null
  private off = 0
  private mode: 'many' | 'single' | 'maybe' = 'many'
  private onConflict?: string

  constructor(private db: FakeDB, private table: string) {}

  select(cols = '*', opts?: { count?: 'exact'; head?: boolean }) {
    if (this.op === 'select') this.selStr = cols
    else { this.wantReturn = true; this.selStr = cols }
    if (opts?.count) this.count = opts.count
    if (opts?.head) this.head = true
    return this
  }
  insert(p: any) { this.op = 'insert'; this.payload = p; return this }
  update(p: any) { this.op = 'update'; this.payload = p; return this }
  upsert(p: any, o?: { onConflict?: string }) { this.op = 'upsert'; this.payload = p; this.onConflict = o?.onConflict; return this }
  delete() { this.op = 'delete'; return this }
  eq(c: string, v: any) { this.preds.push(predicate(c, 'eq', v)); return this }
  neq(c: string, v: any) { this.preds.push(predicate(c, 'neq', v)); return this }
  gt(c: string, v: any) { this.preds.push(predicate(c, 'gt', v)); return this }
  gte(c: string, v: any) { this.preds.push(predicate(c, 'gte', v)); return this }
  lt(c: string, v: any) { this.preds.push(predicate(c, 'lt', v)); return this }
  lte(c: string, v: any) { this.preds.push(predicate(c, 'lte', v)); return this }
  like(c: string, v: string) { this.preds.push(predicate(c, 'like', v)); return this }
  ilike(c: string, v: string) { this.preds.push(predicate(c, 'ilike', v)); return this }
  in(c: string, v: any[]) { this.preds.push(predicate(c, 'in', v)); return this }
  is(c: string, v: any) { this.preds.push(predicate(c, 'is', v)); return this }
  not(c: string, op: string, v: any) {
    if (op === 'in') {
      const list = String(v).replace(/[()"]/g, '').split(',')
      const p = predicate(c, 'in', list); this.preds.push((r) => !p(r)); return this
    }
    const p = predicate(c, op, v)
    // `not.is.null` = IS NOT NULL ; para el resto, negación simple (SQL NULL ya excluido en gt/lt…)
    this.preds.push(op === 'is' ? (r) => !p(r) : (r) => r[c] != null && !p(r))
    return this
  }
  or(expr: string) {
    const conds = splitTop(expr).map((c) => {
      const n = c.match(/^(\w+)\.not\.(\w+)\.(.*)$/) // col.not.op.valor → negación (como PostgREST)
      if (n) { const p = predicate(n[1], n[2], parseVal(n[2], n[3])); return (r: Row) => !p(r) }
      const neg = c.match(/^(\w+)\.not\.(\w+)\.(.*)$/)
      if (neg) { const p = predicate(neg[1], neg[2], parseVal(neg[2], neg[3])); return (r: Row) => !p(r) }
      const m = c.match(/^(\w+)\.(\w+)\.(.*)$/)
      if (!m) throw new Error(`or() no soportado: ${c}`)
      return predicate(m[1], m[2], parseVal(m[2], m[3]))
    })
    this.preds.push((r) => conds.some((p) => p(r)))
    return this
  }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) { this.orders.push({ col, asc: o?.ascending !== false }); return this }
  limit(n: number) { this.lim = n; return this }
  range(desde: number, hasta: number) { this.off = desde; this.lim = hasta - desde + 1; return this }
  single() { this.mode = 'single'; return this }
  maybeSingle() { this.mode = 'maybe'; return this }
  then(res: (v: any) => any, rej?: (e: any) => any) { return Promise.resolve(this.run()).then(res, rej) }

  // ── ejecución ──
  private project(row: Row, sel: string): Row {
    const items = parseSelect(sel)
    if (items.length === 1 && items[0].kind === 'star') return { ...row }
    const out: Row = {}
    for (const it of items) {
      if (it.kind === 'star') Object.assign(out, row)
      else if (it.kind === 'col') out[it.name] = row[it.name]
      else out[it.key] = this.embed(row, it.table, it.sub)
    }
    return out
  }
  private embed(row: Row, table: string, sub: string): any {
    const fk = REL[this.table]?.[table]
    if (fk) {
      const target = this.db.rows(table).find((r) => (table === 'usuarios' ? r.id : r.id) === row[fk])
      if (!target) return null
      const q = new Query(this.db, table)
      return q.project(target, sub)
    }
    const rev = REV[this.table]?.[table]
    if (rev) return this.db.rows(table).filter((r) => r[rev] === row.id).map((r) => new Query(this.db, table).project(r, sub))
    throw new Error(`Relación no definida en el fake: ${this.table} → ${table}`)
  }
  private finish(rows: Row[]): any {
    let out = rows
    for (const o of [...this.orders].reverse()) {
      out = [...out].sort((a, b) => {
        const x = a[o.col], y = b[o.col]
        if (x == null && y == null) return 0
        if (x == null) return 1
        if (y == null) return -1
        return o.asc ? cmp(x, y) : cmp(y, x)
      })
    }
    if (this.lim !== null) out = out.slice(this.off, this.off + this.lim)
    const count = this.count ? rows.length : null
    if (this.head) return { data: null, error: null, count }
    const proj = out.map((r) => this.project(r, this.selStr))
    if (this.mode === 'single') {
      if (proj.length !== 1) return { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }, count }
      return { data: proj[0], error: null, count }
    }
    if (this.mode === 'maybe') {
      if (proj.length > 1) return { data: null, error: { code: 'PGRST116', message: 'multiple rows' }, count }
      return { data: proj[0] ?? null, error: null, count }
    }
    return { data: proj, error: null, count }
  }
  private run(): any {
    const t = this.table
    if (!this.db.tables[t]) return { data: null, error: { code: '42P01', message: `relation "${t}" does not exist` } }
    if (this.db.shouldFail(t, this.op)) return { data: null, error: { code: 'XX000', message: `fallo inyectado en ${t}:${this.op}` } }
    const matches = () => this.db.tables[t].filter((r) => this.preds.every((p) => p(r)))

    if (this.op === 'select') return this.finish(matches())

    if (this.op === 'insert' || this.op === 'upsert') {
      const items: Row[] = Array.isArray(this.payload) ? this.payload : [this.payload]
      const created: Row[] = []
      for (const item of items) {
        const conflictCol = this.onConflict ?? PK[t] ?? 'id'
        if (this.op === 'upsert') {
          const existing = this.db.tables[t].find((r) => r[conflictCol] !== undefined && r[conflictCol] === item[conflictCol])
          if (existing) { Object.assign(existing, item); created.push(existing); continue }
        }
        const row = { ...DEFAULTS[t](), ...item }
        const err = this.db.checkUnique(t, row)
        if (err) return { data: null, error: err }
        this.db.tables[t].push(row)
        created.push(row)
      }
      return this.wantReturn ? this.finish(created) : { data: null, error: null }
    }

    if (this.op === 'update') {
      const rows = matches()
      for (const r of rows) {
        const next = { ...r, ...this.payload }
        const err = this.db.checkUnique(t, next, r)
        if (err) return { data: null, error: err }
      }
      for (const r of rows) Object.assign(r, this.payload)
      return this.wantReturn ? this.finish(rows) : { data: null, error: null }
    }

    // delete
    const rows = matches()
    this.db.tables[t] = this.db.tables[t].filter((r) => !rows.includes(r))
    return this.wantReturn ? this.finish(rows) : { data: null, error: null }
  }
}

export function makeClient(db: FakeDB, user: () => { id: string; email: string } | null) {
  return {
    from: (t: string) => new Query(db, t),
    rpc: async (fn: string, args: any = {}) => {
      db.rpcLlamadas.push({ fn, args })
      if (db.shouldFail(fn, 'rpc')) return { data: null, error: { message: `fallo simulado en ${fn}` } }
      const h = db.rpcs[fn]
      if (!h) return { data: null, error: { message: `función ${fn} no simulada` } }
      return h(args)
    },
    auth: {
      getUser: async () => ({ data: { user: user() }, error: null }),
      getSession: async () => ({ data: { session: user() ? { user: user(), access_token: db.tokenSesion } : null } }),
      signOut: async () => ({ error: null }),
      admin: {
        inviteUserByEmail: async (email: string, opts: any) => {
          const id = randomUUID()
          return { data: { user: { id, email } }, error: null }
        },
        generateLink: async ({ type, email }: { type: string; email: string; options?: any }) => {
          const existente = db.tables.usuarios.find((u) => u.email === email)
          if (type === 'invite' && existente) return { data: null, error: { status: 422, code: 'email_exists', message: 'A user with this email address has already been registered' } }
          const id = existente?.id ?? randomUUID()
          // Como en Supabase real (comprobado): un enlace nuevo invalida el anterior de la misma persona.
          for (const o of OTPS.values()) if (o.email === email && o.codigo) o.usado = true
          const hashed = `hash-${type}-${id}-${OTPS.size}`
          const codigo = String(Math.floor(10_000_000 + Math.random() * 90_000_000)) // Supabase genera 8 dígitos
          OTPS.set(hashed, { id, email, usado: false, codigo })
          return { data: { user: { id, email }, properties: { hashed_token: hashed, action_link: 'x', verification_type: type, email_otp: codigo } }, error: null }
        },
        updateUserById: async (id: string, attrs: any) => { (db as any).bans = (db as any).bans ?? {}; (db as any).bans[id] = attrs.ban_duration; (db as any).authAttrs = (db as any).authAttrs ?? {}; (db as any).authAttrs[id] = attrs; return { data: { user: { id } }, error: null } },
        deleteUser: async (id: string) => {
          db.tables.usuarios = db.tables.usuarios.filter((u) => u.id !== id)
          return { error: null }
        },
      },
    },
    storage: {
      from: (bucket: string) => ({
        upload: async (path: string, cuerpo?: any, opts?: any) => {
          if (db.shouldFail('storage', 'upload')) return { data: null, error: { message: 'fallo simulado al subir' } }
          const k = `${bucket}/${path}`
          if (db.objetos.has(k) && !opts?.upsert) return { data: null, error: { message: 'The resource already exists' } }
          db.objetos.set(k, { bytes: cuerpo?.byteLength ?? 0, contentType: opts?.contentType })
          return { data: { path }, error: null }
        },
        remove: async (rutas: string[]) => {
          if (db.shouldFail('storage', 'remove')) return { data: null, error: { message: 'fallo simulado al borrar' } }
          for (const r of rutas) db.objetos.delete(`${bucket}/${r}`)
          return { data: rutas.map((name) => ({ name })), error: null }
        },
        download: async (path: string) => {
          const o = db.objetos.get(`${bucket}/${path}`)
          if (!o) return { data: null, error: { message: 'Object not found' } }
          return { data: new Blob([new Uint8Array(o.bytes)]), error: null }
        },
        createSignedUrl: async (path: string, seg: number) => {
          if (!db.objetos.has(`${bucket}/${path}`)) return { data: null, error: { message: 'Object not found' } }
          return { data: { signedUrl: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/sign/${bucket}/${path}?token=firma&exp=${seg}` }, error: null }
        },
        getPublicUrl: (path: string) => ({ data: { publicUrl: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}` } }),
      }),
    },
  }
}
