'use client'

import { useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import { createBrowserSupabase } from '@/lib/supabase'

/** Cerrar sesión en el portal y en el panel, arriba a la derecha. Sale solo de este dispositivo. */
export default function BotonCerrarSesion({ className }: { className?: string }) {
  const [saliendo, setSaliendo] = useState(false)
  async function salir() {
    setSaliendo(true)
    await createBrowserSupabase().auth.signOut({ scope: 'local' })
    window.location.href = '/login'
  }
  return <Boton variante="secundario" tamano="chico" className={`min-h-11 min-w-11 ${className ?? ''}`} queHace="Cerrar sesión" cargando={saliendo} onClick={salir} info="Sale de tu cuenta en este dispositivo. Para volver a entrar te enviamos un enlace al correo.">
    <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>
    <span className="sr-only">Cerrar sesión</span>
  </Boton>
}
