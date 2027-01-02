'use client'

import { useState } from 'react'
import Boton from '@/components/ui/base/Boton'
import { createBrowserSupabase } from '@/lib/supabase'

/** Cerrar sesión en el portal y en el panel. Sale solo de este dispositivo. */
export default function BotonCerrarSesion({ tamano }: { tamano?: 'compacto' }) {
  const [saliendo, setSaliendo] = useState(false)
  async function salir() {
    setSaliendo(true)
    await createBrowserSupabase().auth.signOut({ scope: 'local' })
    window.location.href = '/login'
  }
  return <Boton variante="secundario" tamano={tamano} cargando={saliendo} onClick={salir} info="Sale de tu cuenta en este dispositivo. Para volver a entrar te enviamos un enlace al correo.">Cerrar sesión</Boton>
}
