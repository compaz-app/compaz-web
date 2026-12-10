'use client'

import { useState } from 'react'

// Teléfono móvil venezolano: se elige el código (0412, 0414…) de una lista y se escriben solo los 7 números que siguen.
// Así nadie se equivoca con el prefijo. El valor que guarda es +58 + código sin 0 + 7 números (ej. +584121234567).

export const CODIGOS_MOVIL = ['0412', '0422', '0414', '0424', '0416', '0426'] as const

/** Separa un valor guardado en código (sin 0) y los números restantes. */
export function partirTelefono(valor: string): { codigo: string; resto: string } {
  let d = valor.replace(/\D/g, '')
  if (d.startsWith('58')) d = d.slice(2)
  d = d.replace(/^0+/, '')
  return { codigo: d.slice(0, 3), resto: d.slice(3, 10) }
}

export default function TelefonoVE({ valor, onChange, requerido, etiqueta }: {
  valor: string; onChange: (v: string) => void; requerido?: boolean; etiqueta: string
}) {
  const guardado = partirTelefono(valor)
  const [codigo, setCodigo] = useState(guardado.codigo || '412')
  const actual = guardado.codigo || codigo
  const emitir = (c: string, r: string) => onChange(r ? `+58${c}${r}` : '')
  return (
    <div className="flex gap-2">
      <select
        aria-label={`${etiqueta}: código del operador`} value={actual}
        onChange={(e) => { setCodigo(e.target.value); emitir(e.target.value, guardado.resto) }}
        className="shrink-0 rounded-xl border-2 border-borde bg-fondo-lavanda px-2.5 py-3 text-base font-bold text-texto-oscuro outline-none focus:border-morado-medio"
      >
        {CODIGOS_MOVIL.map((c) => <option key={c} value={c.slice(1)}>{c}</option>)}
      </select>
      <input
        required={requerido} type="tel" inputMode="numeric" autoComplete="off" maxLength={8} placeholder="123 4567"
        aria-label={`${etiqueta}: los 7 números después del código`}
        value={guardado.resto}
        onChange={(e) => emitir(actual, e.target.value.replace(/\D/g, '').slice(0, 7))}
        className="min-w-0 flex-1 rounded-xl border-2 border-borde bg-blanco px-3.5 py-3 text-base text-texto-oscuro outline-none focus:border-morado-medio"
      />
    </div>
  )
}
