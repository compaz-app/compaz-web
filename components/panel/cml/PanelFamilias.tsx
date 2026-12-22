'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import type { BandejaCml, LeadCml } from '@/lib/cml-tipos'
import BandejaFamilias from './BandejaFamilias'

async function consultar<T>(id?: string): Promise<T> {
  const q = id ? `?${new URLSearchParams({ idLead: id })}` : ''
  const respuesta = await fetch(`/api/admin/cml${q}`, { cache: 'no-store' })
  const r = await respuesta.json()
  if (!respuesta.ok || r.ok !== true) throw new Error(respuesta.status === 503 ? 'sin_configurar' : 'sin_conexion')
  return r.data as T
}

export default function PanelFamilias() {
  const [datos, setDatos] = useState<BandejaCml>({ estado: 'cargando' })
  const recargar = useCallback(async () => {
    try { setDatos(await consultar<BandejaCml>()) }
    catch (e) { setDatos({ estado: e instanceof Error && e.message === 'sin_configurar' ? 'sin_configurar' : 'sin_conexion' }) }
  }, [])
  useEffect(() => {
    let vigente = true
    void consultar<BandejaCml>().then(datos => { if (vigente) setDatos(datos) }, e => {
      if (vigente) setDatos({ estado: e instanceof Error && e.message === 'sin_configurar' ? 'sin_configurar' : 'sin_conexion' })
    })
    return () => { vigente = false }
  }, [])
  // useSearchParams (filtro y ficha abierta viven en la dirección) necesita un límite de Suspense.
  return <Suspense><BandejaFamilias datos={datos} recargar={recargar} cargarFicha={consultar<LeadCml>} /></Suspense>
}
