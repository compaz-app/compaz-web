import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

// Decisión del dueño: siempre «el compita», en masculino.
test('ningún texto del sistema trata al compita en femenino', () => {
  const femenino = /\b(la|una|las|unas|esta|esa|nuestra|otra) (nueva )?compitas?\b/i
  const malos: string[] = []
  const revisar = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const ruta = join(dir, e.name)
      if (e.isDirectory()) { if (!e.name.includes('prototipo')) revisar(ruta); continue }
      if (!/\.tsx?$/.test(e.name)) continue
      readFileSync(ruta, 'utf8').split('\n').forEach((l, i) => {
        if (femenino.test(l) && !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(l) && !/\/\/.*compita/i.test(l)) malos.push(`${ruta}:${i + 1}`)
      })
    }
  }
  for (const d of ['app', 'components', 'lib']) revisar(d)
  assert.deepEqual(malos, [])
})
