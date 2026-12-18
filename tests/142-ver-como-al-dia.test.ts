// "Ver como…" no se queda atrás (decidido 2026-12-10): toda pantalla del sistema tiene su atajo en Ver como… o en el Mapa del sistema,
// o está en la lista de excepciones de abajo CON su razón. Si agregas una pantalla y esta prueba falla: agrégale su botón
// (app/panel/ver-como/page.tsx) o su fila (app/panel/ver-como/mapa/page.tsx), o anótala aquí con el motivo.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

function paginas(d: string, base = ''): string[] {
  return readdirSync(d).flatMap((n) => {
    const ruta = join(d, n)
    if (statSync(ruta).isDirectory()) return paginas(ruta, `${base}/${n}`)
    return n === 'page.tsx' ? [base || '/'] : []
  })
}

const EXCEPCIONES: Record<string, string> = {
  '/admin': 'solo redirige al panel nuevo',
  '/dashboard': 'solo redirige al portal o al panel según quién entra',
  '/portal': 'se abre desde Ver como…, eligiendo a un cliente (lista de personas)',
  '/compita/perfil': 'se abre desde Ver como…, eligiendo a un compita (lista de personas)',
  '/panel/ver-como/compita/[id]': 'se abre desde la lista de personas',
  '/panel/perfil-publico/[id]': 'se abre desde la ficha de una persona',
  '/onboarding': 'necesita invitación; el equipo lo ve en /panel/ver-como/inscripcion',
  '/documento': 'enlace de un solo uso para volver a subir un documento; el equipo lo ve en la ficha del compita (Pedir otro documento)',
  '/acuerdo': 'enlace con clave que recibe cada compita',
  '/contrato': 'enlace con clave que recibe cada cliente',
  '/pago': 'pantalla de un solo paso del cliente (según su plan)',
  '/cuenta/eliminar': 'pantalla de un solo paso del cliente',
  '/solicitar/hora': 'depende de una solicitud concreta (?solicitud=)',
  '/feedback/[visitaId]': 'enlace con clave de una visita',
  '/llamada/[sala]': 'enlace con clave de una sala',
  '/sala/[token]': 'enlace con clave de una sala',
  '/reagendar/[token]': 'enlace con clave de una visita',
  '/llegada/[token]': 'enlace de un solo uso para la selfie de llegada del compita; no es una pantalla de cuenta',
  '/admin/equipo': 'redirige al panel nuevo (Más, Equipo y permisos)',
  '/admin/postulaciones': 'redirige al panel nuevo',
  '/guia-visual': 'solo en desarrollo',
}
const esPrototipo = (r: string) => r === '/prototipo' || r.startsWith('/prototipo/')

const aparece = (f: string, r: string) => f.includes(`'${r}'`) || f.includes(`"${r}"`)

describe('Ver como… al día', () => {
  const fuente = readFileSync('app/panel/ver-como/page.tsx', 'utf8') + readFileSync('app/panel/ver-como/mapa/page.tsx', 'utf8')
  const rutas = paginas('app').filter((r) => !esPrototipo(r))

  test('toda pantalla tiene atajo o una excepción con razón', () => {
    const sinAtajo = rutas.filter((r) => !aparece(fuente, r) && !EXCEPCIONES[r])
    assert.deepEqual(sinAtajo, [], `Pantallas sin atajo en Ver como… ni excepción: ${sinAtajo.join(', ')}`)
  })

  test('las excepciones apuntan a pantallas que existen (si se borra una, se quita de la lista)', () => {
    const sobran = Object.keys(EXCEPCIONES).filter((r) => !rutas.includes(r))
    assert.deepEqual(sobran, [], `Excepciones de pantallas que ya no existen: ${sobran.join(', ')}`)
  })

  test('no se anota como excepción algo que ya tiene atajo', () => {
    const repetidas = Object.keys(EXCEPCIONES).filter((r) => aparece(fuente, r))
    assert.deepEqual(repetidas, [], `Ya tienen atajo: ${repetidas.join(', ')}`)
  })
})
