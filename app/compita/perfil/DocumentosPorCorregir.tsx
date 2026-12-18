'use client'

import { useState } from 'react'
import EjemplosFotoDocumento from '@/components/onboarding/EjemplosFotoDocumento'
import SubidaDocumento, { type DocumentoSubido } from '@/components/onboarding/SubidaDocumento'

type Pendiente = { documento: 'cedula' | 'antecedentes'; motivo: string; nota: string | null }

// Arriba de «Mi perfil»: los documentos que el equipo marcó con un detalle, con el motivo y la subida ahí mismo.
// Al subirlo el aviso se queda como «recibido» y el equipo lo revisa; el resto del perfil se edita igual que siempre.
export default function DocumentosPorCorregir({ token, pendientes }: { token: string; pendientes: Pendiente[] }) {
  const [subidos, setSubidos] = useState<Record<string, DocumentoSubido | null>>({})
  return (
    <section aria-label="Documentos por corregir" className="mb-8 space-y-4">
      {pendientes.map((p) => {
        const nombre = p.documento === 'cedula' ? 'tu cédula' : 'tus antecedentes penales'
        const listo = !!subidos[p.documento]
        return (
          <div key={p.documento} className={`rounded-2xl border-2 p-4 ${listo ? 'border-verde bg-verde-claro' : 'border-amarillo-marca bg-amarillo-claro'}`}>
            {listo ? (
              <>
                <p className="font-extrabold text-verde-oscuro">Recibimos {nombre}</p>
                <p className="mt-1 text-sm text-texto-medio">Lo revisamos y te avisamos. No tienes que hacer nada más.</p>
              </>
            ) : (
              <div className="space-y-3">
                <div>
                  <p className="font-extrabold text-ambar-oscuro">Hay un detalle con {nombre}</p>
                  <p className="mt-1 text-sm text-texto-oscuro">Ya revisamos tus documentos y con este hay un detalle: {p.motivo}.{p.nota ? ` ${p.nota}` : ''} Súbelo de nuevo aquí. Solo toma un minuto.</p>
                </div>
                <EjemplosFotoDocumento tipo={p.documento === 'cedula' ? 'cedula' : 'certificado'} />
                <SubidaDocumento
                  tipo={p.documento} token={token} aceptaPdf={p.documento === 'antecedentes'} endpoint="/api/compita/perfil/documento"
                  textoBoton={p.documento === 'cedula' ? 'Subir foto' : 'Subir PDF o foto'} valor={subidos[p.documento] ?? null}
                  onChange={(v) => setSubidos((s) => ({ ...s, [p.documento]: v }))}
                />
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}
