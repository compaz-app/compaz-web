// Las horas al compita se dicen en hora de Venezuela, y el cliente ve el rechazo en su portal.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('ningún aviso al compita habla de «hora de Caracas»', () => {
  for (const f of ['lib/plantillas-aviso.ts', 'lib/citas.ts', 'lib/que-me-toca.ts']) assert.doesNotMatch(readFileSync(f, 'utf8'), /\(hora de Caracas\)/, f)
  assert.match(readFileSync('lib/plantillas-aviso.ts', 'utf8'), /todas las horas son hora de Venezuela/)
})
test('el aviso de rechazo se quita cuando ya hay una solicitud nueva', () => {
  assert.match(readFileSync('lib/rechazos-recientes.ts', 'utf8'), /neq\('estado', 'rechazada'\)/)
})
test('el portal muestra los rechazos en Inicio', () => {
  assert.match(readFileSync('app/portal/page.tsx', 'utf8'), /rechazosRecientes\(uid\)/)
})
