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
  return <Boton variante="secundario" tamano="chico" className={className} queHace="Cerrar sesión" cargando={saliendo} onClick={salir} info="Sale de tu cuenta en este dispositivo. Para volver a entrar te enviamos un enlace al correo."><span className="sm:hidden">Salir</span><span className="hidden sm:inline">Cerrar sesión</span></Boton>
}
