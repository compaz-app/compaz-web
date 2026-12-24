// La regla «primero el ambiente de prueba, después main» debe ser la misma para todas las IA: Claude lee CLAUDE.md y las demás leen AGENTS.md.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const regla = (archivo: string) => /<!-- regla-pruebas:inicio[\s\S]*?regla-pruebas:fin -->/.exec(readFileSync(archivo, 'utf8'))?.[0] ?? ''

test('CLAUDE.md y AGENTS.md traen la misma regla del ambiente de prueba', () => {
  assert.match(regla('CLAUDE.md'), /Primero el ambiente de prueba, después main/)
  assert.equal(regla('AGENTS.md'), regla('CLAUDE.md'))
})
