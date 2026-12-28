// Rechazados fuera de las listas, y los nombres de columna que fallaban en la base real (revisión 2026-12-28).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { VISTAS_COMPITA, type FilaCompita } from '@/lib/panel-personas-tipos'

test('un compita rechazado solo sale en su vista', () => {
  const fila = { estado: 'Nuevo', tardias: 0, inactivoH: null, rechazado: true } as unknown as FilaCompita
  assert.deepEqual(VISTAS_COMPITA.filter((v) => v.f(fila)).map((v) => v.id), ['rechazados'])
})
test('las consultas usan las columnas que existen', () => {
  assert.match(readFileSync('lib/resumen-diario.ts', 'utf8'), /\.gte\('creada_en'/)
  assert.doesNotMatch(readFileSync('lib/cuenta-eliminar.ts', 'utf8'), /from\('visitas'\)\.update\([^)]*ficha_personas/)
  assert.match(readFileSync('app/api/pago/confirmar/route.ts', 'utf8'), /pago simulado \$\{solicitud_id\}/)
  assert.doesNotMatch(readFileSync('app/pago/page.tsx', 'utf8'), /href="\/terminos"/)
})
