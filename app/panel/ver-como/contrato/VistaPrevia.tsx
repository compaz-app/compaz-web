'use client'

import LecturaContrato from '@/components/contrato/LecturaContrato'
import type { TextoContrato } from '@/lib/contratos'

export default function VistaPrevia({ texto }: { texto: TextoContrato }) {
  return (
    <LecturaContrato
      cargar={async () => ({ ok: true, datos: { texto, aceptado: false, requerido: true } })}
      aceptar={async () => ({ ok: false, error: 'Es una vista previa: no se guardó ninguna aceptación.' })}
      casilla="He leído y acepto los términos del contrato de prestación de servicios de Compaz."
      info="En la pantalla del cliente guarda su aceptación. En esta vista previa no guarda nada."
    />
  )
}
