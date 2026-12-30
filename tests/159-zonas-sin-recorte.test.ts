import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validarPerfil } from '@/lib/validar'

test('las zonas se guardan completas, sin recortar a 100 letras', () => {
  const zona = Array.from({ length: 12 }, (_, i) => `Miranda — Municipio ${i}`).join(', ')
  const r = validarPerfil({ zona })
  assert.ok(r.ok)
  assert.equal(r.datos.zona, zona)
})

test('una lista desmedida se rechaza en vez de cortarse', () => {
  assert.equal(validarPerfil({ zona: 'x'.repeat(2001) }).ok, false)
})
