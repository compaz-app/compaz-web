// Revisión automática de la foto de un documento (cédula, certificado) al subirla: rechaza lo claramente inservible, con un mensaje que dice qué hacer.
// Es CONSERVADORA a propósito: prefiere dejar pasar una foto dudosa (que el equipo revisa) a rechazar una buena. NO detecta una foto de una pantalla;
// eso lo cubren el aviso en el formulario y la revisión del equipo. Si no se puede analizar, la deja pasar.
// Nitidez: la energía del Laplaciano a escala fina contra la de escala gruesa. Una imagen nítida mantiene detalle fino (razón cercana a 1.2); una borrosa lo pierde
// (0.7 con desenfoque leve, 0.2 con desenfoque fuerte). Se rechaza por debajo de UMBRAL_NITIDEZ.
// Una foto con superficies lisas tiene poco detalle fino aunque esté enfocada: por eso el umbral deja margen.

// Bajado de 0.55 a 0.40 (2026-12-19): una foto nítida de prueba midió 0.53 y se rechazó (falso rechazo). Una borrosa de verdad queda bajo 0.3.
export const UMBRAL_NITIDEZ = 0.40
export const MEDIA_MINIMA_LUZ = 50
export const LADO_MAYOR_MINIMO = 1000
export const LADO_MENOR_MINIMO = 600

export type MotivoRechazo = 'borrosa' | 'oscura' | 'pequena'
export type ResultadoCalidad = { ok: true } | { ok: false; motivo: MotivoRechazo; mensaje: string }

export const MENSAJES_CALIDAD: Record<MotivoRechazo, string> = {
  borrosa: 'Salió borrosa. Vuelve a tomarla con más luz y sin mover el teléfono.',
  oscura: 'Está muy oscura. Busca más luz y vuelve a tomarla.',
  pequena: 'Es muy pequeña. Acércate un poco y vuelve a tomarla.',
}

/** Desviación estándar del Laplaciano de una imagen en grises (data en un byte por píxel). Función pura. */
export function desviacionLaplaciano(data: Uint8Array, w: number, h: number): number {
  let s = 0, s2 = 0, n = 0
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      const v = data[i - 1] + data[i + 1] + data[i - w] + data[i + w] - 4 * data[i]
      s += v; s2 += v * v; n++
    }
  }
  if (!n) return 0
  const m = s / n
  return Math.sqrt(Math.max(0, s2 / n - m * m))
}

/** Decide con números ya medidos (para poder probarlo sin imágenes). */
export function decidirCalidad(m: { ancho: number; alto: number; media: number; nitidez: number }): ResultadoCalidad {
  const mayor = Math.max(m.ancho, m.alto), menor = Math.min(m.ancho, m.alto)
  if (mayor < LADO_MAYOR_MINIMO || menor < LADO_MENOR_MINIMO) return { ok: false, motivo: 'pequena', mensaje: MENSAJES_CALIDAD.pequena }
  if (m.media < MEDIA_MINIMA_LUZ) return { ok: false, motivo: 'oscura', mensaje: MENSAJES_CALIDAD.oscura }
  if (m.nitidez < UMBRAL_NITIDEZ) return { ok: false, motivo: 'borrosa', mensaje: MENSAJES_CALIDAD.borrosa }
  return { ok: true }
}

export async function evaluarCalidad(entrada: Uint8Array): Promise<ResultadoCalidad> {
  try {
    const sharp = (await import('sharp')).default
    const base = sharp(Buffer.from(entrada), { failOn: 'error' }).rotate()
    const meta = await base.clone().toBuffer({ resolveWithObject: true }).then((r) => r.info)
    const gris = async (ancho: number) => {
      const { data, info } = await base.clone().resize({ width: ancho }).greyscale().raw().toBuffer({ resolveWithObject: true })
      return { data: new Uint8Array(data), w: info.width, h: info.height }
    }
    const fino = await gris(800), grueso = await gris(200)
    const a = desviacionLaplaciano(fino.data, fino.w, fino.h), b = desviacionLaplaciano(grueso.data, grueso.w, grueso.h)
    let suma = 0
    for (let i = 0; i < fino.data.length; i++) suma += fino.data[i]
    const medidas = { ancho: meta.width, alto: meta.height, media: suma / fino.data.length, nitidez: b > 0 ? a / b : 1 }
    // TEMPORAL (calibración, solo en desarrollo): se quita cuando el umbral quede ajustado con fotos reales.
    if (process.env.NODE_ENV !== 'production') console.log('[calidad-documento] medidas', JSON.stringify({ ...medidas, media: Math.round(medidas.media), nitidez: Number(medidas.nitidez.toFixed(3)), finoDE: Number(a.toFixed(2)), gruesoDE: Number(b.toFixed(2)) }))
    return decidirCalidad(medidas)
  } catch (e) {
    console.error('[calidad-documento] no se pudo analizar; se deja pasar:', e instanceof Error ? e.message : e)
    return { ok: true }
  }
}
