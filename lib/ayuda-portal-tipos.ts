// Lo puro del botón «Ayuda» del portal (sin servidor): temas y límites. Lo usan la pantalla, las rutas y el panel.
export const TEMAS_AYUDA = {
  visita: 'Tengo un problema con una visita',
  plan: 'Tengo una duda sobre mi plan o un pago',
  pagina: 'Algo no funciona en la página',
  sugerencia: 'Tengo una sugerencia',
  otra: 'Otra cosa',
} as const
export type TemaAyuda = keyof typeof TEMAS_AYUDA
export const esTemaAyuda = (v: unknown): v is TemaAyuda => typeof v === 'string' && Object.hasOwn(TEMAS_AYUDA, v)

export const MAX_TEXTO_AYUDA = 1500
/** Freno contra envíos descontrolados: mensajes por cliente en una hora. */
export const MAX_AYUDA_HORA = 5

export interface MensajeAyuda { id: string; tema: TemaAyuda; autor: 'cliente' | 'equipo'; texto: string; creado_en: string; abierto: boolean }

/** Dirección de la pantalla de ayuda (el tema elegido vive en la dirección, para que sobreviva a recargar). */
export const rutaAyuda = (o: { tema?: TemaAyuda | null; preview?: string | null } = {}): string =>
  `/portal?${new URLSearchParams({ ayuda: '1', ...(o.tema ? { tema: o.tema } : {}), ...(o.preview ? { preview: o.preview } : {}) }).toString()}`
