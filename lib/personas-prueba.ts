// Personas de prueba: un compita ya verificado (sale en el mapa) o un cliente ya activo (con plan de cortesía de $0). Van a la base real:
// por eso llevan «(prueba)» en el nombre. Se quitan desde su ficha en Personas, como cualquier otra persona.
import { randomUUID } from 'node:crypto'
import { createAdminSupabase } from '@/lib/supabase-server'
import { anotarAccion } from '@/lib/acciones-equipo'
import { generarTokenPerfil } from '@/lib/compita-tokens'
import { PLANES, PLANES_IDS, VIGENCIA_CREDITOS_DIAS } from '@/lib/planes'
import { TERMINOS_VERSION } from '@/lib/terminos'
import { ZONAS_MUNICIPIOS } from '@/lib/venezuela'
import { revisarCorreo } from '@/lib/validar'
import { SITE_URL } from '@/lib/email'
import { esc } from '@/lib/html'

export type PersonaPrueba = { nombre: string; enlace: string }
type Res = { ok: true; data: PersonaPrueba } | { ok: false; error: string; status: number }
const mal = (status: number, error: string): Res => ({ ok: false, status, error })

export const zonaValida = (zona: string): boolean => {
  const [e, m] = zona.split(' — ')
  return !!ZONAS_MUNICIPIOS[e]?.includes(m)
}

export async function crearCompitaPrueba(nombre: string, zona: string, actorCorreo: string): Promise<Res> {
  if (!zonaValida(zona)) return mal(400, 'Elige el estado y el municipio')
  const { data, error } = await createAdminSupabase().from('compitas').insert({
    nombre, apellido: '(prueba)', zona, estado: 'activo', verificado: true, es_demo: false, visitas_realizadas: 0, acuerdo_exento: true,
    descripcion: 'Perfil de prueba. No es un compita real.', servicios: ['Compañía', 'Paseos y caminatas'],
    horarios_disponibles: ['lunes', 'martes', 'miércoles', 'jueves', 'viernes'].map((dia) => ({ dia, inicio: '09:00', fin: '17:00' })),
    telegram_chat_id: '0', // sin Telegram no sale en el mapa; «0» no es de nadie, así que no le llega ningún aviso
  }).select('id').single()
  if (error || !data) return mal(500, 'No se pudo crear el compita de prueba')
  const token = await generarTokenPerfil(String(data.id))
  await anotarAccion(actorCorreo, `creó un compita de prueba (${esc(nombre)})`, { tipo: 'compita', id: String(data.id), nombre })
  return { ok: true, data: { nombre: `${nombre} (prueba)`, enlace: `${SITE_URL}/compita/perfil?token=${encodeURIComponent(token)}` } }
}

export async function crearClientePrueba(nombre: string, zona: string, correo: string, actorCorreo: string): Promise<Res> {
  if (!zonaValida(zona)) return mal(400, 'Elige el estado y el municipio')
  const email = (correo || `prueba-${randomUUID().slice(0, 8)}@prueba.micompaz.com`).toLowerCase()
  const rev = revisarCorreo(email)
  if (!rev.ok) return mal(400, rev.error)
  const admin = createAdminSupabase()
  // Crea la cuenta y devuelve el enlace de entrada, sin enviar ningún correo. Falla si el correo ya existe: nunca toca una cuenta real.
  const link = await admin.auth.admin.generateLink({ type: 'invite', email, options: { data: { nombre } } })
  if (link.error || !link.data?.user || !link.data.properties?.hashed_token) return mal(409, 'No se pudo crear: puede que ese correo ya tenga cuenta. Usa otro o déjalo vacío.')
  const { user, properties } = link.data
  const ahora = new Date()
  const nombreCompleto = `${nombre} (prueba)`
  const { error: eU } = await admin.from('usuarios').upsert({
    id: user.id, email, nombre: nombreCompleto, activado: true, zona, contrato_exento: true,
    familiar_nombre: 'Familiar de prueba', familiar_edad: 75, telefono: '+10000000000',
    terminos_version: TERMINOS_VERSION, terminos_aceptados_en: ahora.toISOString(),
  }, { onConflict: 'id' })
  const plan = PLANES_IDS[0]
  const { error: eP } = eU ? { error: eU } : await admin.from('pagos_plan').insert({
    usuario_id: user.id, tipo: 'plan', plan, visitas: PLANES[plan].visitas, monto_usd: 0, metodo: 'otro', referencia: 'PRUEBA', registrado_por: actorCorreo,
    estado: 'activo', inicio: ahora.toISOString(), vence: new Date(ahora.getTime() + VIGENCIA_CREDITOS_DIAS * 86_400_000).toISOString(),
  })
  if (eP) {
    console.error('[persona-prueba]', eP.message)
    await admin.from('usuarios').delete().eq('id', user.id)
    await admin.auth.admin.deleteUser(user.id)
    return mal(500, 'No se pudo crear el cliente de prueba')
  }
  await admin.from('usuarios').update({ plan_contratado: plan, plan_inicio: ahora.toISOString() }).eq('id', user.id)
  await anotarAccion(actorCorreo, `creó un cliente de prueba (${esc(nombre)})`, { tipo: 'cliente', id: user.id, nombre: nombreCompleto })
  const tipo = properties.verification_type ?? 'invite'
  return { ok: true, data: { nombre: nombreCompleto, enlace: `${SITE_URL}/auth/confirm?token_hash=${encodeURIComponent(properties.hashed_token)}&type=${tipo}` } }
}
