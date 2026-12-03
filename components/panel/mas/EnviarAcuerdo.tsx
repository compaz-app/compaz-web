'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Boton from '@/components/ui/base/Boton'

// Le manda otra vez al compita el enlace para aceptar su acuerdo (Telegram, o correo si aún no conectó Telegram).
export default function EnviarAcuerdo({ compitaId }: { compitaId: string }) {
  const router = useRouter()
  const [estado, setEstado] = useState<'' | 'enviando' | 'enviado' | string>('')
  async function enviar() {
    setEstado('enviando')
    const r = await fetch('/api/admin/enviar-acuerdo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ compita_id: compitaId }) })
    const j = await r.json().catch(() => null)
    if (!r.ok) { setEstado(j?.error ?? 'No se pudo enviar.'); return }
    setEstado('enviado'); router.refresh()
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <Boton tamano="compacto" variante="secundario" onClick={enviar} disabled={estado === 'enviando'} cargando={estado === 'enviando'}
        info="Le manda al compita un enlace nuevo para leer y aceptar el acuerdo, por Telegram o por correo. El enlace sirve 7 días.">Enviar enlace</Boton>
      {estado === 'enviado' && <span className="text-xs text-verde-oscuro">Enviado</span>}
      {estado && estado !== 'enviando' && estado !== 'enviado' && <span className="text-xs text-rojo-oscuro">{estado}</span>}
    </div>
  )
}
