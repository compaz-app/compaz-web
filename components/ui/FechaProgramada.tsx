'use client'

import { colors } from '@/lib/design'
import { hoyVE } from '@/lib/format'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'

// Listas desplegables en lugar del calendario del teléfono: en iPhone la casilla vacía no muestra nada y no se entendía dónde tocar.
const HORAS = Array.from({ length: 33 }, (_, i) => `${String(6 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`) // 06:00 a 22:00
const nombreHora = (h: string) => { const [a, m] = h.split(':').map(Number); return `${a % 12 || 12}:${String(m).padStart(2, '0')} ${a < 12 ? 'a. m.' : 'p. m.'}` }
const nombreDia = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('es-VE', { weekday: 'long', day: 'numeric', month: 'long' })

interface Props {
  visitaId: string
  fechaActual: string | null
  horaInicioActual: string | null
  horaFinActual: string | null
  compitaNombre: string
}

export default function FechaProgramada({ visitaId, fechaActual, horaInicioActual, horaFinActual, compitaNombre }: Props) {
  const hoy = hoyVE() // el día de Venezuela, igual que el servidor (en UTC, de noche «hoy» quedaba rechazado)
  const [fecha, setFecha] = useState(fechaActual ?? '')
  const [horaVE, setHoraVE] = useState('')
  useEffect(() => {
    function actualizar() {
      setHoraVE(new Date().toLocaleTimeString('es-VE', { timeZone: 'America/Caracas', hour: '2-digit', minute: '2-digit', hour12: true }))
    }
    actualizar()
    const t = setInterval(actualizar, 30_000)
    return () => clearInterval(t)
  }, [])
  const [horaInicio, setHoraInicio] = useState(horaInicioActual?.slice(0, 5) ?? '')
  const [horaFin, setHoraFin] = useState(horaFinActual?.slice(0, 5) ?? '')
  const [guardando, setGuardando] = useState(false)
  const [guardada, setGuardada] = useState(!!(fechaActual && horaInicioActual && horaFinActual))
  const [errorGuardar, setErrorGuardar] = useState('')
  // Con la confirmación del compita encendida, la hora queda PROPUESTA hasta que ella responda.
  const [pendiente, setPendiente] = useState(false)
  const router = useRouter()
  // Sin dirección y contacto en el sitio no se puede agendar: el botón queda apagado y se explica por qué (el servidor también lo exige).
  const [direccionOk, setDireccionOk] = useState<boolean | null>(null)
  useEffect(() => {
    let vivo = true
    const cargar = () => { fetch('/api/visita/direccion').then((r) => r.json()).then((d) => { if (vivo && d?.ok) setDireccionOk(!!d.data.registrada) }).catch(() => { /* sin dato: el servidor decide al enviar */ }) }
    cargar(); window.addEventListener('compaz:direccion', cargar)
    return () => { vivo = false; window.removeEventListener('compaz:direccion', cargar) }
  }, [])

  const valido = fecha && fecha >= hoy && horaInicio && horaFin && horaFin > horaInicio && direccionOk !== false

  // El botón apagado siempre dice qué falta (en el iPhone las casillas vacías no muestran nada).
  const faltan = [!fecha && 'el día', !horaInicio && 'la hora de inicio', !horaFin && 'la hora de fin'].filter(Boolean)
  const falta = faltan.length ? `Para confirmar falta elegir ${faltan.join(', ')}.` : fecha < hoy ? 'Ese día ya pasó en Venezuela. Elige otro.' : ''

  const [intento, setIntento] = useState(false)

  const dias = Array.from({ length: 60 }, (_, i) => hoyVE(i))
  const horas = [...new Set([...HORAS, horaInicio, horaFin].filter(Boolean))].sort()

  async function guardar() {
    // El botón siempre se puede tocar: si algo falta, lo dice.
    if (!valido) { setIntento(true); return }
    setGuardando(true)
    setErrorGuardar('')
    try {
      const res = await fetch('/api/visita/fecha', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visita_id: visitaId, fecha_programada: fecha, hora_inicio: horaInicio.slice(0, 5), hora_fin: horaFin.slice(0, 5) }),
      })
      if (res.ok) {
        const d = await res.json().catch(() => ({}))
        setPendiente(d?.data?.estado === 'pendiente_confirmacion')
        setGuardada(true)
        router.refresh()
      } else {
        const data = await res.json().catch(() => ({}))
        setErrorGuardar(data.error ?? 'No se pudo guardar la fecha.')
      }
    } finally {
      setGuardando(false)
    }
  }

  const fechaFormateada = fecha
    ? new Date(fecha + 'T00:00:00').toLocaleDateString('es-VE', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : null

  const inputStyle = {
    border: '2px solid #86EFAC', borderRadius: '8px', padding: '6px 10px',
    fontFamily: 'Inter, sans-serif', fontSize: '14px', color: '#1A0A3C',
    background: 'white',
  }

  return (
    <div style={{ background: '#F0FDF4', border: '2px solid #86EFAC', borderRadius: '12px', padding: '14px 18px', marginBottom: '12px' }}>
      <p style={{ fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 700, color: '#15803d', fontSize: '14px', margin: '0 0 4px' }}>
        ¿Acordaron una fecha con {compitaNombre}?
      </p>
      <p style={{ fontFamily: 'Inter, sans-serif', fontSize: '12px', color: '#166534', margin: '0 0 10px' }}>
        Todos los horarios son en hora de Venezuela (VET){horaVE ? ` · Ahora en Venezuela: ${horaVE.replace(/\.$/, '')}` : ''}.
      </p>
      {errorGuardar && (
        <p style={{ color: '#E05520', fontSize: '13px', margin: '0 0 8px', fontFamily: 'Inter, sans-serif' }}>{errorGuardar}</p>
      )}
      {pendiente && <p role="status" style={{ color: colors.verdeOscuro, fontSize: '13px', fontWeight: 700, lineHeight: 1.5, margin: '8px 0 0' }}>Le pedimos a tu compita que confirme esa hora. Te avisamos por correo apenas responda; si no puede, eliges otra sin costo.</p>}
      {guardada && fecha && horaInicio && horaFin ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <span style={{ color: '#166534', fontSize: '14px', fontWeight: 600, textTransform: 'capitalize' }}>
            ✓ {fechaFormateada} · {horaInicio} – {horaFin}
          </span>
          <button
            onClick={() => setGuardada(false)}
            style={{ background: 'none', border: 'none', color: '#15803d', fontSize: '12px', cursor: 'pointer', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 700, textDecoration: 'underline', padding: 0 }}
          >
            Cambiar
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <label style={{ flex: '1 1 100%', fontSize: '12px', fontWeight: 700, color: colors.verdeOscuro }}>Día
    <select value={fecha} onChange={(e) => { setFecha(e.target.value); setGuardada(false) }} style={{ ...inputStyle, width: '100%', minHeight: '48px', fontSize: '16px' }}>
                <option value="">Elige el día</option>
                {dias.map((x) => <option key={x} value={x}>{nombreDia(x)}</option>)}
              </select>
            </label>
            <label style={{ flex: '1 1 130px', fontSize: '12px', fontWeight: 700, color: colors.verdeOscuro }}>Desde
    <select value={horaInicio} onChange={(e) => { setHoraInicio(e.target.value); setGuardada(false) }} style={{ ...inputStyle, width: '100%', minHeight: '48px', fontSize: '16px' }}>
                <option value="">Elige la hora</option>
                {horas.map((x) => <option key={x} value={x}>{nombreHora(x)}</option>)}
              </select>
            </label>
            <label style={{ flex: '1 1 130px', fontSize: '12px', fontWeight: 700, color: colors.verdeOscuro }}>Hasta
    <select value={horaFin} onChange={(e) => { setHoraFin(e.target.value); setGuardada(false) }} style={{ ...inputStyle, width: '100%', minHeight: '48px', fontSize: '16px' }}>
                <option value="">Elige la hora</option>
                {horas.map((x) => <option key={x} value={x}>{nombreHora(x)}</option>)}
              </select>
            </label>
          </div>
          {direccionOk === false && (
            <p role="alert" style={{ background: colors.amarilloClaro, borderRadius: '8px', padding: '8px 12px', color: colors.moradoProfundo, fontSize: '13px', fontWeight: 700, lineHeight: 1.5, margin: 0, fontFamily: 'Inter, sans-serif' }}>
              Primero registra la dirección y los datos del beneficiario del servicio (en «¿Dónde será esta visita?»). Sin eso no se puede confirmar la visita.
            </p>
          )}
          {horaInicio && horaFin && horaFin <= horaInicio && (
            <p style={{ color: '#E05520', fontSize: '12px', margin: 0, fontFamily: 'Inter, sans-serif' }}>
              La hora de fin debe ser después de la hora de inicio.
            </p>
          )}
          {intento && (falta || direccionOk === false) && <p role="alert" style={{ color: colors.rojo, fontSize: '13px', fontWeight: 700, margin: 0 }}>{falta || 'Primero registra la dirección en «¿Dónde será esta visita?».'}</p>}
          <button
            onClick={guardar}
            disabled={guardando}
            style={{
              background: guardando ? '#D4C9E8' : '#22C55E',
              color: 'white', border: 'none', borderRadius: '9999px', padding: '8px 20px',
              fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '13px',
              cursor: guardando ? 'not-allowed' : 'pointer', alignSelf: 'flex-start',
            }}
          >
            {guardando ? 'Confirmando…' : '✓ Confirmar visita'}
          </button>
        </div>
      )}
    </div>
  )
}
