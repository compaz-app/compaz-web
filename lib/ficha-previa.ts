// Lo que la familia ya escribió al apuntarse en la página (teléfono y dónde vive su familiar), para no pedírselo dos veces en la ficha.
import { createAdminSupabase } from '@/lib/supabase-server'
import { separarUbicacion } from '@/lib/captacion'
import { ZONAS_MUNICIPIOS } from '@/lib/venezuela'

export type FichaPrevia = { telefono: string; zona_estado: string; zona_municipio: string }

export async function fichaPrevia(clienteId: string): Promise<FichaPrevia> {
  const db = createAdminSupabase()
  const { data: u } = await db.from('usuarios').select('email, telefono, zona').eq('id', clienteId).maybeSingle()
  const usuario = u as { email: string | null; telefono: string | null; zona: string | null } | null
  const email = usuario?.email?.trim().toLowerCase()
  const { data: p } = email
    ? await db.from('postulaciones').select('telefono_declarado, ubicacion_declarada').eq('email_declarado', email).eq('tipo', 'familia').order('recibida_en', { ascending: false }).limit(1)
    : { data: [] }
  const registro = (p?.[0] ?? null) as { telefono_declarado: string | null; ubicacion_declarada: string | null } | null
  // Lo guardado en la cuenta manda; el registro solo rellena lo que falte.
  const [guardadoEstado, guardadoMunicipio] = (usuario?.zona ?? '').split(' — ')
  const { ciudad, region } = separarUbicacion(registro?.ubicacion_declarada ?? '')
  const estado = [guardadoEstado, region, ciudad].find((x) => !!x && x in ZONAS_MUNICIPIOS) ?? ''
  const municipio = [guardadoMunicipio, ciudad].find((x) => !!x && !!ZONAS_MUNICIPIOS[estado]?.includes(x)) ?? ''
  return { telefono: usuario?.telefono || registro?.telefono_declarado || '', zona_estado: estado, zona_municipio: municipio }
}
