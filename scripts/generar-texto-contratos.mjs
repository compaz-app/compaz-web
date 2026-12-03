// Convierte los borradores de docs/contratos/*.md en lib/contratos-texto.ts (el texto que muestra y guarda el sistema).
// Uso: node scripts/generar-texto-contratos.mjs
// Se quitan las notas de cambio (líneas en cursiva que empiezan por CAMBIO, NUEVA, SIN CAMBIO, BORRADOR, Versión o PENDIENTE).
// Los números que salen de Ajustes se escriben como {{TOPE_USD}}, {{MESES_NO_CONTRATAR}} y {{MESES_DATOS_COMPITA}} y se rellenan al mostrar el texto.
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const esNota = (l) => /^\*(CAMBIO|NUEVA|SIN CAMBIO|BORRADOR|Versión|Pendiente|PENDIENTE)/.test(l.trim())

function convertir(archivo, reemplazos, titulo) {
  let md = readFileSync(path.join(raiz, 'docs/contratos', archivo), 'utf8')
  for (const [de, a] of reemplazos) {
    if (!de.test(md)) throw new Error(`${archivo}: no encontré ${de}`)
    md = md.replace(de, a)
  }
  const secciones = []
  let intro = []
  for (const [i, bloque] of md.split(/\n---\n/).entries()) {
    const parrafos = []
    let tituloSeccion = ''
    for (const l of bloque.split('\n').map((x) => x.replace(/\s+$/, ''))) {
      if (!l.trim() || esNota(l) || l.startsWith('# ') || l.trim() === '**Compaz**') continue
      if (l.startsWith('## ')) { tituloSeccion = l.slice(3).trim(); continue }
      parrafos.push(l.trim())
    }
    if (!parrafos.length && !tituloSeccion) continue
    if (i === 0 && !tituloSeccion) { intro = parrafos; continue }
    secciones.push({ titulo: tituloSeccion, parrafos })
  }
  if (/\[___\]|\{\{(?!TOPE_USD|MESES_NO_CONTRATAR|MESES_DATOS_COMPITA)/.test(JSON.stringify(secciones))) throw new Error(`${archivo}: quedó un espacio en blanco o un número sin nombre`)
  return { titulo, intro, secciones }
}

const cliente = convertir('contrato-cliente-v1.1-borrador.md', [
  [/USD 150 \(provisional para la prueba piloto\)/g, 'USD {{TOPE_USD}}'],
  [/durante \[___\] meses después de su terminación/g, 'durante {{MESES_NO_CONTRATAR}} meses después de su terminación'],
], 'Contrato de prestación de servicios de acompañamiento')

const compita = convertir('acuerdo-compita-v1.1-borrador.md', [
  [/durante \[___\] meses después de su terminación/g, 'durante {{MESES_NO_CONTRATAR}} meses después de su terminación'],
  [/durante \[___\] después de terminada/g, 'durante {{MESES_DATOS_COMPITA}} meses después de terminada'],
], 'Acuerdo de vinculación como Compita')

const ts = `// GENERADO por scripts/generar-texto-contratos.mjs desde docs/contratos/*.md. No editar a mano:
// se edita el borrador en docs/contratos y se regenera. Los números entre {{ }} salen de Ajustes al mostrar el texto.
export interface SeccionContrato { titulo: string; parrafos: string[] }

export const TITULO_CONTRATO_CLIENTE = ${JSON.stringify(cliente.titulo)}
export const INTRO_CONTRATO_CLIENTE: string[] = ${JSON.stringify(cliente.intro, null, 2)}
export const SECCIONES_CONTRATO_CLIENTE: SeccionContrato[] = ${JSON.stringify(cliente.secciones, null, 2)}

export const TITULO_ACUERDO_COMPITA = ${JSON.stringify(compita.titulo)}
export const INTRO_ACUERDO_COMPITA: string[] = ${JSON.stringify(compita.intro, null, 2)}
export const SECCIONES_ACUERDO_COMPITA: SeccionContrato[] = ${JSON.stringify(compita.secciones, null, 2)}
`
writeFileSync(path.join(raiz, 'lib/contratos-texto.ts'), ts)
console.log(`Cliente: ${cliente.secciones.length} secciones. Compita: ${compita.secciones.length} secciones.`)
