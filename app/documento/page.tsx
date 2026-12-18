'use client'

import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import EjemplosFotoDocumento from '@/components/onboarding/EjemplosFotoDocumento'
import SubidaDocumento, { type DocumentoSubido } from '@/components/onboarding/SubidaDocumento'

// Volver a subir UN documento (cédula o antecedentes) cuando el equipo marcó un detalle. Se entra con un enlace de un solo uso que llega por correo y Telegram.
type Estado = { fase: 'cargando' } | { fase: 'invalido' } | { fase: 'listo'; documento: 'cedula' | 'antecedentes'; nombre: string }

function SubirDocumento() {
  const token = useSearchParams().get('token') ?? ''
  const [estado, setEstado] = useState<Estado>({ fase: 'cargando' })
  const [subido, setSubido] = useState<DocumentoSubido | null>(null)

  useEffect(() => {
    let vivo = true
    fetch(`/api/verificacion/reenviar?token=${encodeURIComponent(token)}`)
      .then((r) => r.json())
      .then((j) => { if (vivo) setEstado(j?.data?.valido ? { fase: 'listo', documento: j.data.documento, nombre: j.data.nombre } : { fase: 'invalido' }) })
      .catch(() => { if (vivo) setEstado({ fase: 'invalido' }) })
    return () => { vivo = false }
  }, [token])

  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <h1 className="text-2xl font-extrabold text-morado-profundo">Compaz</h1>
      {estado.fase === 'cargando' && <p className="mt-6 text-texto-medio">Cargando...</p>}
      {estado.fase === 'invalido' && (
        <div className="mt-6 rounded-2xl border border-borde bg-blanco p-5">
          <p className="font-bold text-morado-profundo">Este enlace ya no sirve</p>
          <p className="mt-1 text-sm text-texto-medio">Ya se usó o venció. Escríbenos y te mandamos uno nuevo.</p>
        </div>
      )}
      {estado.fase === 'listo' && !subido && (
        <div className="mt-6 space-y-4 rounded-2xl border border-borde bg-blanco p-5">
          <p className="text-lg font-bold text-morado-profundo">Hola, {estado.nombre}</p>
          <p className="text-texto-medio">
            {estado.documento === 'cedula' ? 'Sube de nuevo la foto de tu cédula.' : 'Sube de nuevo tu certificado de antecedentes penales, en PDF o en foto.'} Solo toma un minuto.
          </p>
          <EjemplosFotoDocumento tipo={estado.documento === 'cedula' ? 'cedula' : 'certificado'} />
          <SubidaDocumento
            tipo={estado.documento} token={token} aceptaPdf={estado.documento === 'antecedentes'} endpoint="/api/verificacion/reenviar"
            textoBoton={estado.documento === 'cedula' ? 'Subir foto' : 'Subir PDF o foto'} valor={subido} onChange={setSubido}
          />
        </div>
      )}
      {estado.fase === 'listo' && subido && (
        <div className="mt-6 rounded-2xl border-2 border-verde bg-verde-claro p-5">
          <p className="font-bold text-verde-oscuro">Listo, lo recibimos</p>
          <p className="mt-1 text-sm text-texto-medio">Lo revisamos y te avisamos. No tienes que hacer nada más.</p>
        </div>
      )}
    </main>
  )
}

export default function DocumentoPage() {
  return <Suspense fallback={<main className="mx-auto max-w-xl px-4 py-8 text-morado-claro">Cargando...</main>}><SubirDocumento /></Suspense>
}
