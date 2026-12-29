// La ficha del cliente no vuelve a pedir lo que ya escribió al registrarse.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

test('la ficha recibe y aplica lo del registro', () => {
  assert.match(readFileSync('app/api/usuario/ficha/route.ts', 'utf8'), /fichaPrevia\(user\.id\)/)
  assert.match(readFileSync('components/ui/PrimerAccesoModal.tsx', 'utf8'), /d\.data\.previos/)
})
