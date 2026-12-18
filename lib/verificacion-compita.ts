// Verificación de identidad del compita al registrarse: cédula, antecedentes penales, redes, referencias y declaración jurada.
// Validación pura (sin base de datos) para poder probarla; el guardado vive en guardarVerificacion.
import { createHash } from 'crypto'
import { createAdminSupabase } from '@/lib/supabase-server'
import { normalizarTelefono } from '@/lib/captacion'
import type { Revision } from '@/lib/revision-parte'

export const BUCKET_DOCUMENTOS = 'documentos-compitas'
export { DECLARACION_VERSION, DECLARACION_TEXTO, DECLARACION_PROVISIONAL } from '@/lib/declaracion-compita'
import { DECLARACION_VERSION } from '@/lib/declaracion-compita'

export type Referencia = { nombre: string; telefono: string; cargo: string }
export type Redes = { instagram?: string; facebook?: string; x?: string; otra?: string }
export type VerificacionLimpia = {
  cedula: string
  cedula_foto_ruta: string
  antecedentes_ruta: string
  redes: Redes
  referencias: Referencia[]
}

/** Carpeta privada de las subidas de un registro en curso: sale del token de invitación, así nadie puede apuntar a archivos de otra persona. */
export function carpetaPendiente(token: string): string {
  return `pendientes/${createHash('sha256').update(token).digest('hex').slice(0, 32)}`
}

// «otra» (TikTok, LinkedIn, YouTube...) no tiene lista de sitios: se acepta cualquier enlace público válido (ver normalizarRed).
const HOSTS: Record<Exclude<keyof Redes, 'otra'>, string[]> = {
  instagram: ['instagram.com', 'www.instagram.com'],
  facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
  x: ['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com'],
}

/** Acepta «https://instagram.com/usuario» o «instagram.com/usuario». Devuelve la URL https limpia, '' si está vacío o null si es inválida. */
export function normalizarRed(red: keyof Redes, valor: unknown): string | null {
  if (typeof valor !== 'string' || !valor.trim()) return ''
  let v = valor.trim().slice(0, 200)
  if (!/^https?:\/\//i.test(v)) v = `https://${v}`
  try {
    const u = new URL(v)
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null
    const host = u.hostname.toLowerCase()
    if (red === 'otra') {
      // Cualquier red pública, pero un sitio real: con punto, sin usuario/clave en la dirección, sin puerto y que no sea una IP ni un nombre interno.
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) || /^\d+(\.\d+){3}$/.test(host) || host.endsWith('.local') || host.endsWith('.internal')) return null
      if (u.username || u.password || u.port) return null
    } else if (!HOSTS[red].includes(host)) return null
    if (u.pathname.replace(/\//g, '').length < 2) return null // sin usuario no sirve
    return `https://${u.hostname.toLowerCase()}${u.pathname}`
  } catch { return null }
}

/** «V» o «E» + 6 a 9 dígitos. Se guarda como V-12345678. */
export function normalizarCedula(tipo: unknown, numero: unknown): string | null {
  const t = typeof tipo === 'string' ? tipo.trim().toUpperCase() : ''
  const n = typeof numero === 'string' ? numero.replace(/[.\s]/g, '') : ''
  if (t !== 'V' && t !== 'E') return null
  if (!/^\d{6,9}$/.test(n)) return null
  return `${t}-${n}`
}

function rutaPropia(ruta: unknown, carpeta: string, prefijo: 'cedula' | 'antecedentes'): string | null {
  if (typeof ruta !== 'string') return null
  if (!ruta.startsWith(`${carpeta}/${prefijo}-`) || ruta.includes('..') || ruta.length > 200) return null
  return ruta
}

/** Valida lo que manda el formulario. `carpeta` es la del token del registro (carpetaPendiente). */
export function validarVerificacion(body: Record<string, unknown>, carpeta: string): { ok: true; datos: VerificacionLimpia } | { ok: false; error: string } {
  const cedula = normalizarCedula(body.cedula_tipo, body.cedula_numero)
  if (!cedula) return { ok: false, error: 'La cédula debe ser V o E y de 6 a 9 números, sin puntos.' }

  const cedula_foto_ruta = rutaPropia(body.cedula_foto_ruta, carpeta, 'cedula')
  if (!cedula_foto_ruta) return { ok: false, error: 'Falta la foto de tu cédula.' }
  const antecedentes_ruta = rutaPropia(body.antecedentes_ruta, carpeta, 'antecedentes')
  if (!antecedentes_ruta) return { ok: false, error: 'Falta tu certificado de antecedentes penales.' }

  const redes: Redes = {}
  for (const red of ['instagram', 'facebook', 'x', 'otra'] as const) {
    const r = normalizarRed(red, (body.redes as Record<string, unknown> | undefined)?.[red])
    if (r === null) return { ok: false, error: `El enlace de ${red === 'x' ? 'X' : red === 'instagram' ? 'Instagram' : red === 'facebook' ? 'Facebook' : 'tu otra red'} no es válido. Copia el enlace de tu perfil.` }
    if (r) redes[red] = r
  }
  // Las redes NO son obligatorias (decidido 2026-12-10): ayudan a la aprobación, pero no bloquean el registro. Si se escribe un enlace, debe ser de su red (en «otra» vale cualquier sitio público).

  const refs = body.referencias
  if (!Array.isArray(refs) || refs.length !== 2) return { ok: false, error: 'Necesitamos 2 referencias laborales recientes.' }
  const referencias: Referencia[] = []
  for (const r of refs as Record<string, unknown>[]) {
    const nombre = typeof r?.nombre === 'string' ? r.nombre.trim().slice(0, 80) : ''
    const cargo = typeof r?.cargo === 'string' ? r.cargo.trim().slice(0, 80) : ''
    const telefono = typeof r?.telefono === 'string' ? normalizarTelefono(r.telefono) : null
    if (nombre.length < 2) return { ok: false, error: 'Escribe el nombre de cada referencia.' }
    if (cargo.length < 2) return { ok: false, error: 'Escribe el cargo de cada referencia.' }
    if (!telefono) return { ok: false, error: 'El teléfono de cada referencia debe ser válido, por ejemplo 0412 123 4567.' }
    referencias.push({ nombre, telefono, cargo })
  }
  if (referencias[0].telefono === referencias[1].telefono) return { ok: false, error: 'Las dos referencias deben ser personas distintas.' }

  if (body.acepta_declaracion !== true) return { ok: false, error: 'Debes aceptar la declaración de veracidad para registrarte.' }

  return { ok: true, datos: { cedula, cedula_foto_ruta, antecedentes_ruta, redes, referencias } }
}

export async function existeCedula(cedula: string): Promise<boolean> {
  const { data } = await createAdminSupabase().from('compita_verificacion').select('compita_id').eq('cedula', cedula).maybeSingle()
  return !!data
}

export async function guardarVerificacion(compitaId: string, d: VerificacionLimpia): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await createAdminSupabase().from('compita_verificacion').insert({
    compita_id: compitaId, cedula: d.cedula, cedula_foto_ruta: d.cedula_foto_ruta, antecedentes_ruta: d.antecedentes_ruta,
    redes: d.redes, referencias: d.referencias, declaracion_version: DECLARACION_VERSION,
  })
  return error ? { ok: false, error: error.message } : { ok: true }
}

/** Para el panel: datos de verificación con enlaces firmados de 5 minutos a los dos documentos. */
export async function leerVerificacion(compitaId: string) {
  const admin = createAdminSupabase()
  const { data } = await admin.from('compita_verificacion').select('*').eq('compita_id', compitaId).maybeSingle()
  if (!data) return null
  const firmar = async (ruta: string) => (await admin.storage.from(BUCKET_DOCUMENTOS).createSignedUrl(ruta, 300)).data?.signedUrl ?? null
  return { ...data, revision: (data.revision ?? {}) as Revision, cedula_foto_url: await firmar(data.cedula_foto_ruta), antecedentes_url: await firmar(data.antecedentes_ruta) }
}
