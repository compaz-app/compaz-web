import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { db, limpiar, mkCompita, mkCliente } from './harness'
import { contarChatsNuevos } from '@/lib/chat-pendientes'

beforeEach(limpiar)

test('cuenta conversaciones con mensajes nuevos de cliente o compita, no mensajes ni avisos del equipo', async () => {
  const j = mkCompita({ nombre: 'Juan' }); const a = mkCliente({ email: 'a@mail.test', nombre: 'Ana' })
  const v = db.seed('visitas', { usuario_id: a.id, compita_id: j.id, estado: 'pre_visita' })
  const antes = new Date(Date.now() - 60_000).toISOString()
  db.seed('mensajes', { visit_id: v.id, origen: 'admin', tipo: 'texto', contenido: 'plan:x', created_at: new Date().toISOString() })
  assert.equal(await contarChatsNuevos(antes), 0)
  for (const origen of ['cliente', 'compita']) db.seed('mensajes', { visit_id: v.id, origen, tipo: 'texto', contenido: 'Hola', created_at: new Date().toISOString() })
  assert.equal(await contarChatsNuevos(antes), 1)
  assert.equal(await contarChatsNuevos(new Date(Date.now() + 60_000).toISOString()), 0)
})
