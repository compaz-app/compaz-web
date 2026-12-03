import type { Metadata, Viewport } from 'next'

// El contrato es privado de cada cliente: nunca se indexa.
export const metadata: Metadata = { title: 'Contrato de servicio | Compaz', robots: { index: false, follow: false } }
export const viewport: Viewport = { viewportFit: 'cover' }

export default function ContratoLayout({ children }: { children: React.ReactNode }) {
  return children
}
