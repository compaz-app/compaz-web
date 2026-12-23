// POST /api/admin/persona-prueba — { tipo: 'cliente' | 'compita', nombre, zona, correo? }. Crea una persona de prueba ya aprobada.
// Pide «cuentas»: salta la verificación, así que no basta con poder invitar.
import { NextRequest } from 'next/server'
import { requierePermiso } from '@/lib/permisos'
import { crearClientePrueba, crearCompitaPrueba } from '@/lib/personas-prueba'
import { ok, err } from '@/lib/api'

export async function POST(req: NextRequest) {
  const g = await requierePermiso('cuentas'); if (!g.ok) return g.res
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
  const nombre = texto(b.nombre), zona = texto(b.zona)
  if (nombre.length < 2 || nombre.length > 80 || (b.tipo !== 'cliente' && b.tipo !== 'compita')) return err('Datos inválidos')
  const r = b.tipo === 'cliente' ? await crearClientePrueba(nombre, zona, texto(b.correo), g.actor.correo) : await crearCompitaPrueba(nombre, zona, g.actor.correo)
  return r.ok ? ok(r.data) : err(r.error, r.status)
}
