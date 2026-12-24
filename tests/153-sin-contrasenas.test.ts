/* eslint-disable */
// Decidido 2026-12-23: Compaz entra solo con enlace o código por correo. Una cuenta con contraseña se puede atacar directo en Supabase (/auth/v1/token),
// sin pasar por los límites de intentos de Compaz. Por eso ningún código puede crear ni usar contraseñas de cuentas.
import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const CARPETAS = ['app', 'components', 'lib', 'netlify', 'scripts']
const ENTRADA = /\bsignInWithPassword\b|\bresetPasswordForEmail\b|\.auth\.signUp\s*\(/
const CUENTA = /\b(?:createUser|updateUserById|updateUser)\s*\(/g

function archivos(d: string): string[] {
  return readdirSync(d).flatMap((n) => {
    if (n === 'node_modules' || n.startsWith('.')) return []
    const p = join(d, n)
    return statSync(p).isDirectory() ? archivos(p) : /\.(ts|tsx|mts|js|mjs|jsx)$/.test(n) ? [p] : []
  })
}

/** Lo que va entre los paréntesis de una llamada, a partir de la posición que sigue al paréntesis que abre. */
function argumentos(s: string, desde: number): string {
  let nivel = 1, i = desde
  for (; i < s.length && nivel > 0; i++) { if (s[i] === '(') nivel++; else if (s[i] === ')') nivel-- }
  return s.slice(desde, i)
}

const usaContrasena = (s: string): boolean =>
  ENTRADA.test(s) || [...s.matchAll(CUENTA)].some((m) => /\bpassword(?:_hash)?\b/.test(argumentos(s, m.index! + m[0].length)))

describe('cuentas sin contraseña', () => {
  test('el detector reconoce las formas de crear o usar una contraseña, y deja pasar el acceso por correo', () => {
    assert.ok(usaContrasena('supabase.auth.signInWithPassword({ email, password })'))
    assert.ok(usaContrasena('supabase.auth.signUp({ email, password })'))
    assert.ok(usaContrasena('admin.auth.admin.createUser({\n  email,\n  password: clave(),\n})'))
    assert.ok(usaContrasena('admin.auth.admin.updateUserById(id, { password })'))
    assert.ok(!usaContrasena('admin.auth.admin.createUser({ email, email_confirm: true })'))
    assert.ok(!usaContrasena("admin.auth.admin.generateLink({ type: 'magiclink', email })"))
  })
  test('ningún archivo crea ni usa contraseñas de cuentas', () => {
    const todos = CARPETAS.flatMap(archivos)
    assert.ok(todos.length > 100, 'la búsqueda no encontró los archivos del proyecto')
    assert.deepEqual(todos.filter((f) => usaContrasena(readFileSync(f, 'utf8'))), [], 'Compaz no usa contraseñas: el acceso es por enlace o código de correo (generateLink y verifyOtp).')
  })
})
