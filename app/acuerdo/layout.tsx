import type { Metadata, Viewport } from 'next'

// El acuerdo del compita es privado: se entra con un enlace firmado y nunca se indexa.
export const metadata: Metadata = { title: 'Acuerdo de vinculación | Compaz', robots: { index: false, follow: false } }
export const viewport: Viewport = { viewportFit: 'cover' }

export default function AcuerdoLayout({ children }: { children: React.ReactNode }) {
  return children
}
