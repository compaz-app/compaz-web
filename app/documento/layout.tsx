import type { Metadata, Viewport } from 'next'

// Volver a subir un documento es privado: se entra con un enlace de un solo uso y nunca se indexa.
export const metadata: Metadata = { title: 'Sube tu documento | Compaz', robots: { index: false, follow: false } }
export const viewport: Viewport = { viewportFit: 'cover' }

export default function DocumentoLayout({ children }: { children: React.ReactNode }) {
  return children
}
