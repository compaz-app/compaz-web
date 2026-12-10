/* eslint-disable */
// "Ver como…": la búsqueda se sanea, las rutas exigen permiso y la vista del compita no filtra contactos.
import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { limpiarBusqueda } from '@/lib/panel-ver-como'

describe('Ver como…', () => {
  test('la búsqueda exige 2 letras y quita comodines', () => {
    assert.equal(limpiarBusqueda('a'), ''); assert.equal(limpiarBusqueda(undefined), '')
    assert.equal(limpiarBusqueda('  Ma%ría,(x) '), 'Ma ría x')
    assert.equal(limpiarBusqueda('x'.repeat(200)).length, 60)
  })
  test('las páginas exigen el permiso monitorear y la del compita queda anotada', () => {
    for (const f of ['app/panel/ver-como/page.tsx', 'app/panel/ver-como/mapa/page.tsx', 'app/panel/ver-como/errores/page.tsx', 'app/panel/ver-como/compita/[id]/page.tsx']) assert.match(readFileSync(f, 'utf8'), /puede\(actor, 'monitorear'\)/)
    assert.match(readFileSync('app/panel/ver-como/compita/[id]/page.tsx', 'utf8'), /registrarAcceso/)
  })
  test('la vista del compita no trae teléfono, correo ni el id de Telegram', () => {
    const t = readFileSync('lib/panel-ver-como.ts', 'utf8')
    assert.doesNotMatch(t, /telefono|email|correo\b.*select/i)
    assert.match(t, /const \{ telegram_chat_id, \.\.\.perfil \}/)
  })
})
