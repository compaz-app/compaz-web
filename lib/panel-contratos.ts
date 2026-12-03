// Más, Contratos: lee quién aceptó el contrato (clientes) o el acuerdo (compitas) y en qué versión. Solo lectura. No trae teléfonos ni correos.
import { createAdminSupabase } from '@/lib/supabase-server'
import { CONTRATO_CLIENTE_VERSION, ACUERDO_COMPITA_VERSION, contratoRequerido, acuerdoRequerido } from '@/lib/contratos'
import { estadoContrato, type FilaContrato, type DatosContratos } from '@/lib/panel-contratos-tipos'

const LIMITE = 500

export async function listarContratos(): Promise<DatosContratos> {
  const db = createAdminSupabase()
  const [us, cs, ac] = await Promise.all([
    db.from('usuarios').select('id, nombre, contrato_exento').order('created_at', { ascending: false }).limit(LIMITE),
    db.from('compitas').select('id, nombre, acuerdo_exento, verificado, estado').order('created_at', { ascending: false }).limit(LIMITE),
    db.from('contratos_aceptados').select('persona_tipo, persona_id, version, texto_hash, aceptado_en').order('aceptado_en', { ascending: false }).limit(LIMITE * 4),
  ])
  for (const r of [us, cs, ac]) if (r.error) throw new Error(`No se pudo leer los contratos: ${r.error.message}`)

  // La última aceptación de cada persona (la lista viene de la más reciente a la más antigua).
  const ultima = new Map<string, { version: string; hash: string; en: string }>()
  for (const a of (ac.data ?? []) as { persona_tipo: string; persona_id: string; version: string; texto_hash: string; aceptado_en: string }[]) {
    const k = `${a.persona_tipo}:${a.persona_id}`
    if (!ultima.has(k)) ultima.set(k, { version: a.version, hash: a.texto_hash, en: a.aceptado_en })
  }
  const dato = (tipo: 'cliente' | 'compita', id: string) => ultima.get(`${tipo}:${id}`) ?? null

  const filas: FilaContrato[] = []
  for (const u of (us.data ?? []) as { id: string; nombre: string | null; contrato_exento: boolean | null }[]) {
    const a = dato('cliente', u.id)
    filas.push({ id: u.id, tipo: 'cliente', nombre: u.nombre || 'Sin nombre', aprobado: true, version: a?.version ?? null, aceptadoEn: a?.en ?? null, hash: a?.hash.slice(0, 10) ?? null,
      estado: estadoContrato({ requerido: contratoRequerido(u), versionAceptada: a?.version ?? null, vigente: CONTRATO_CLIENTE_VERSION }) })
  }
  for (const c of (cs.data ?? []) as { id: string; nombre: string | null; acuerdo_exento: boolean | null; verificado: boolean | null }[]) {
    const a = dato('compita', c.id)
    filas.push({ id: c.id, tipo: 'compita', nombre: c.nombre || 'Sin nombre', aprobado: !!c.verificado, version: a?.version ?? null, aceptadoEn: a?.en ?? null, hash: a?.hash.slice(0, 10) ?? null,
      estado: estadoContrato({ requerido: acuerdoRequerido(c), versionAceptada: a?.version ?? null, vigente: ACUERDO_COMPITA_VERSION }) })
  }
  return { filas, vigentes: { cliente: CONTRATO_CLIENTE_VERSION, compita: ACUERDO_COMPITA_VERSION } }
}
