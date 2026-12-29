'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { DECLARACION_TEXTO } from '@/lib/declaracion-compita'
import { useSearchParams } from 'next/navigation'
import { ZONAS_MUNICIPIOS as ZONAS } from '@/lib/venezuela'
import { colors } from '@/lib/design'
import { horasLibresSemana, HORAS_MINIMAS_SEMANA } from '@/lib/compita-perfil'
import TelefonoVE from '@/components/onboarding/TelefonoVE'
import PantallaInicio, { AvisoPlazo } from '@/components/onboarding/PantallaInicio'
import EjemplosFotoDocumento from '@/components/onboarding/EjemplosFotoDocumento'
import SubidaDocumento, { type DocumentoSubido } from '@/components/onboarding/SubidaDocumento'
import { AVISO_FRAUDE } from '@/lib/avisos-seguridad'
import { reducirFoto } from '@/lib/reducir-foto'

// ── Servicios ─────────────────────────────────────────────────────────────────

const SERVICIOS_GRUPOS = [
  {
    grupo: 'Compañía y ocio',
    items: [
      'Conversación y compañía',
      'Juegos de mesa y entretenimiento',
      'Lectura en voz alta',
      'Manualidades y actividades creativas',
      'Apoyo emocional',
      'Acompañamiento espiritual o religioso',
      'Ir a la iglesia o actividades de fe',
    ],
  },
  {
    grupo: 'Salidas y movilidad',
    items: [
      'Acompañamiento a citas y consultas',
      'Paseos y caminatas',
      'Compras y mandados',
      'Trámites y diligencias',
    ],
  },
  {
    grupo: 'Actividad física y bienestar',
    items: [
      'Ejercicio y movilidad adaptada',
      'Caminatas terapéuticas',
      'Yoga o meditación',
      'Fisioterapia (si tienes formación)',
      'Artes marciales o deporte adaptado (si tienes formación)',
    ],
  },
  {
    grupo: 'Alimentación',
    items: [
      'Preparación de comidas simples',
      'Acompañamiento a comer',
    ],
  },
]

// ── Barra de progreso ─────────────────────────────────────────────────────────

function BarraProgreso({ paso }: { paso: number }) {
  const pasos = ['Tus datos', 'Lo que ofreces', 'Verificación', 'Telegram']
  return (
    <nav style={{ background: colors.moradoProfundo, padding: '0 16px', position: 'sticky', top: 0, zIndex: 40 }}>
      <div style={{ maxWidth: '640px', margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', height: '56px' }}>
        <span style={{ color: colors.blanco, fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '18px', flexShrink: 0 }}>
          Compaz
        </span>
        <ol aria-label="Pasos del registro" style={{ display: 'flex', alignItems: 'center', gap: '4px', listStyle: 'none', margin: 0, padding: 0 }}>
          {pasos.map((nombre, idx) => {
            const num = idx + 1
            const activo = num === paso
            const hecho = num < paso
            return (
              <li key={nombre} aria-current={activo ? 'step' : undefined} style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                {idx > 0 && <span aria-hidden="true" style={{ width: '10px', height: '2px', background: hecho || activo ? colors.naranja : 'rgba(255,255,255,0.25)', flexShrink: 0 }} />}
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px', background: activo ? colors.naranja : 'rgba(255,255,255,0.1)', borderRadius: '9999px', padding: activo ? '4px 10px 4px 6px' : '4px 6px' }}>
                  <span style={{ width: '20px', height: '20px', borderRadius: '50%', background: activo ? colors.blanco : hecho ? colors.naranja : 'rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: 800, color: activo ? colors.naranja : colors.blanco, flexShrink: 0 }}>
                    {hecho ? '✓' : num}
                  </span>
                  {activo && <span style={{ fontSize: '12px', fontWeight: 700, color: colors.blanco, fontFamily: 'Inter, sans-serif', whiteSpace: 'nowrap' }}>{nombre}</span>}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </nav>
  )
}

// ── Componente ────────────────────────────────────────────────────────────────

function OnboardingForm({ vistaPrevia }: { vistaPrevia: boolean }) {
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''
  // Vista previa sin invitación: solo con la prop (la pasa la pantalla del panel, que ya exige sesión del equipo) o en desarrollo (localhost). Con ?preview=1 en producción no hace nada.
  const preview = vistaPrevia || (searchParams.get('preview') === '1' && process.env.NODE_ENV !== 'production')

  const [step, setStep] = useState<'form' | 'telegram'>('form')
  // Enlace de un solo uso para corregir los datos tras registrarse (si el correo estaba mal, el código del bot no llegaría).
  const [editToken, setEditToken] = useState<string | null>(null)
  const [corrigiendo, setCorrigiendo] = useState(false)
  const [tokenValido, setTokenValido] = useState<boolean | null>(null)
  const [vence, setVence] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorForm, setErrorForm] = useState<string | null>(null)
  const [fotoPreview, setFotoPreview] = useState<string | null>(null)
  const fotoRef = useRef<HTMLInputElement>(null)

  const [estado, setEstado] = useState('')
  const [municipio, setMunicipio] = useState('')
  const [zonas, setZonas] = useState<string[]>([])
  const [form, setForm] = useState({
    nombre: '',
    email: '',
    telefono: '',
    descripcion: '',
    servicios: [] as string[],
  })

  // Disponibilidad horaria: día + rango en bloques de 1 hora (8:00–20:00 VE)
  type HorarioItem = { dia: string; inicio: string; fin: string }
  const DIAS_SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
  const BLOQUES_HORA = Array.from({ length: 13 }, (_, i) => {
    const h = 8 + i  // 08:00 … 20:00
    return `${String(h).padStart(2, '0')}:00`
  })

  // Verificación de identidad. A propósito NO se guarda en el borrador del navegador: son datos sensibles.
  const [ver, setVer] = useState({
    cedula_tipo: 'V', cedula_numero: '', instagram: '', facebook: '', x: '', otra: '', acepta: false,
    refs: [{ nombre: '', telefono: '', cargo: '' }, { nombre: '', telefono: '', cargo: '' }],
  })
  const [verDeclaracion, setVerDeclaracion] = useState(false)
  // Documentos ya subidos (solo su ruta privada; no es un dato sensible y sí se guarda en el borrador para no volver a pedirlos).
  const [docs, setDocs] = useState<{ cedula: DocumentoSubido | null; antecedentes: DocumentoSubido | null }>({ cedula: null, antecedentes: null })
  // 0 = pantalla de inicio; 1 a 3 = las tres pantallas del formulario.
  const [paso, setPaso] = useState(0)

  const [horarios, setHorarios] = useState<HorarioItem[]>([])
  const [horarioDia, setHorarioDia] = useState('')
  const [horarioInicio, setHorarioInicio] = useState('08:00')
  const [horarioFin, setHorarioFin] = useState('17:00')
  const [horarioError, setHorarioError] = useState<string | null>(null)
  const [tieneBorrador, setTieneBorrador] = useState(false)

  const ORDEN_DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
  const BORRADOR_KEY = `compaz_onboarding_${token || 'preview'}`

  function seSuperpone(existentes: HorarioItem[], dia: string, inicio: string, fin: string): boolean {
    return existentes.some(
      (h) => h.dia === dia && inicio < h.fin && fin > h.inicio
    )
  }

  function agregarHorario() {
    if (!horarioDia || horarioInicio >= horarioFin) return
    if (seSuperpone(horarios, horarioDia, horarioInicio, horarioFin)) {
      setHorarioError(`Ya tienes un horario para ${horarioDia} que se superpone con ${horarioInicio}–${horarioFin}. Elimínalo primero o elige otro rango.`)
      return
    }
    setHorarioError(null)
    setHorarios((prev) => {
      const nuevo = [...prev, { dia: horarioDia, inicio: horarioInicio, fin: horarioFin }]
      return nuevo.sort((a, b) => {
        const di = ORDEN_DIAS.indexOf(a.dia) - ORDEN_DIAS.indexOf(b.dia)
        return di !== 0 ? di : a.inicio.localeCompare(b.inicio)
      })
    })
    setHorarioDia('')
  }

  function aplicarATodos() {
    if (horarioInicio >= horarioFin) return
    const conflictos = ORDEN_DIAS.filter((dia) => seSuperpone(horarios, dia, horarioInicio, horarioFin))
    if (conflictos.length > 0) {
      setHorarioError(`Hay superposición en: ${conflictos.join(', ')}. Elimina esos horarios primero.`)
      return
    }
    setHorarioError(null)
    setHorarios((prev) => {
      const nuevos = ORDEN_DIAS.filter((dia) => !prev.some((h) => h.dia === dia))
        .map((dia) => ({ dia, inicio: horarioInicio, fin: horarioFin }))
      const combinado = [...prev, ...nuevos]
      return combinado.sort((a, b) => {
        const di = ORDEN_DIAS.indexOf(a.dia) - ORDEN_DIAS.indexOf(b.dia)
        return di !== 0 ? di : a.inicio.localeCompare(b.inicio)
      })
    })
    setHorarioDia('')
  }

  function quitarHorario(idx: number) {
    setHorarios((prev) => prev.filter((_, i) => i !== idx))
    setHorarioError(null)
  }

  function quitarZona(z: string) {
    setZonas((prev) => prev.filter((x) => x !== z))
  }

  useEffect(() => {
    if (preview) { setTokenValido(true); return }
    if (!token) { setTokenValido(false); return }
    fetch(`/api/onboarding/validar-token?token=${token}`)
      .then((r) => r.json())
      .then((d) => {
        setTokenValido(d.valido ?? false)
        setVence(d.vence ?? null)
        // Compita del CMC: su nombre y correo ya se conocen.
        if (d.precarga) {
          const p = d.precarga
          setForm((f) => ({
            ...f, nombre: f.nombre || p.nombre, email: f.email || p.email, telefono: f.telefono || (/^\+58(412|422|414|424|416|426)\d{7}$/.test(p.telefono ?? '') ? p.telefono : ''), // solo si es un móvil venezolano válido
            descripcion: f.descripcion || p.descripcion || '', servicios: f.servicios.length ? f.servicios : (p.servicios ?? []),
          }))
          // Lo que ya tenía en su perfil, para que solo corrija y complete (lo que el borrador del navegador ya trae no se pisa).
          if (p.zona) setZonas((z) => z.length ? z : String(p.zona).split(', ').map((x: string) => x.trim()).filter(Boolean))
          if (p.horarios?.length) setHorarios((h) => h.length ? h : p.horarios)
          if (p.foto_url) setFotoPreview((f) => f ?? p.foto_url)
        }
      })
      .catch(() => setTokenValido(false))
  }, [token, preview])

  // Cargar borrador guardado
  useEffect(() => {
    try {
      const raw = localStorage.getItem(BORRADOR_KEY)
      if (!raw) return
      const saved = JSON.parse(raw)
      if (saved.form) setForm(saved.form)
      if (saved.zonas) setZonas(saved.zonas)
      if (saved.horarios) setHorarios(saved.horarios)
      if (saved.docs) setDocs(saved.docs)
      setPaso(saved.paso >= 1 && saved.paso <= 3 ? saved.paso : 1)
      setTieneBorrador(true)
    } catch { /* localStorage bloqueado o dato corrupto */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [BORRADOR_KEY])

  // Guardar borrador en cada cambio
  useEffect(() => {
    try {
      const hayAlgo = form.nombre || form.email || form.descripcion || zonas.length > 0 || horarios.length > 0
      if (!hayAlgo) return
      localStorage.setItem(BORRADOR_KEY, JSON.stringify({ form, zonas, horarios, docs, paso }))
    } catch { /* localStorage bloqueado */ }
  }, [form, zonas, horarios, docs, paso, BORRADOR_KEY])

  // Al cambiar de pantalla se vuelve arriba.
  useEffect(() => { if (paso > 0) window.scrollTo({ top: 0 }) }, [paso])

  function toggleServicio(s: string) {
    setForm((prev) => ({
      ...prev,
      servicios: prev.servicios.includes(s)
        ? prev.servicios.filter((x) => x !== s)
        : [...prev.servicios, s],
    }))
  }

  const ultimoPaso = corrigiendo ? 2 : 3

  /** Lo que falta en una pantalla. Cada pantalla se revisa antes de dejar pasar a la siguiente. */
  function faltantesDe(n: number): string[] {
    const f: string[] = []
    if (n === 1) {
      if (!form.nombre.trim()) f.push('nombre completo')
      if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) f.push('correo electrónico válido')
      if (!/^\+58(412|422|414|424|416|426)\d{7}$/.test(form.telefono)) f.push('teléfono de WhatsApp (código y 7 números)')
      if (zonas.length === 0) f.push('al menos una zona')
    }
    if (n === 2) {
      if (!form.descripcion.trim()) f.push('sobre ti')
      if (form.servicios.length === 0) f.push('al menos un servicio')
      if (horasLibresSemana(horarios) < HORAS_MINIMAS_SEMANA) f.push(`al menos ${HORAS_MINIMAS_SEMANA} horas libres por semana`)
    }
    if (n === 3) {
      if (!/^\d{6,9}$/.test(ver.cedula_numero.replace(/[.\s]/g, ''))) f.push('número de cédula (6 a 9 números)')
      if (!docs.cedula) f.push('foto de la cédula')
      if (!docs.antecedentes) f.push('certificado de antecedentes penales')
      if (ver.refs.some((r) => !r.nombre.trim() || !/^\+58(412|422|414|424|416|426)\d{7}$/.test(r.telefono) || !r.cargo.trim())) f.push('las 2 referencias laborales completas')
      if (!ver.acepta) f.push('aceptar la declaración de veracidad')
    }
    return f
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const faltantes = faltantesDe(paso)
    if (faltantes.length > 0) {
      setErrorForm(`Faltan campos: ${faltantes.join(', ')}`)
      return
    }
    setErrorForm(null)
    if (paso < ultimoPaso) { setPaso(paso + 1); return }
    // Última pantalla: se revisa todo de nuevo por si algo quedó atrás.
    for (let n = 1; n < ultimoPaso; n++) {
      const f = faltantesDe(n)
      if (f.length > 0) { setPaso(n); setErrorForm(`Faltan campos: ${f.join(', ')}`); return }
    }
    // Vista previa (sin invitación): no se envía nada; solo se muestra cómo sigue la pantalla de Telegram.
    if (preview) { setCorrigiendo(false); setStep('telegram'); return }
    setLoading(true)

    try {
      const zona = zonas.join(', ')
      const fotoFile = fotoRef.current?.files?.[0]
      let foto_url: string | null = null

      if (fotoFile) {
        const fd = new FormData()
        fd.append('foto', await reducirFoto(fotoFile)) // se reduce en el teléfono antes de subirla
        fd.append('nombre', form.nombre)
        fd.append('token', token)
        const uploadRes = await fetch('/api/onboarding/upload-foto', { method: 'POST', body: fd })
        const uploadData = await uploadRes.json()
        if (uploadData.url) foto_url = uploadData.url
      }

      const res = await fetch(corrigiendo ? '/api/onboarding/corregir' : '/api/onboarding/registrar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: form.nombre, email: form.email, telefono: form.telefono, descripcion: form.descripcion, servicios: form.servicios,
          zona, foto_url, token, horarios_disponibles: horarios,
          ...(corrigiendo
            ? { edit_token: editToken }
            : {
              cedula_tipo: ver.cedula_tipo, cedula_numero: ver.cedula_numero, cedula_foto_ruta: docs.cedula?.ruta ?? '', antecedentes_ruta: docs.antecedentes?.ruta ?? '',
              redes: { instagram: ver.instagram, facebook: ver.facebook, x: ver.x, otra: ver.otra }, referencias: ver.refs, acepta_declaracion: ver.acepta,
            }),
        }),
      })

      if (res.ok) {
        try { localStorage.removeItem(BORRADOR_KEY) } catch { /* ignorar */ }
        const d = await res.json().catch(() => null) as { data?: { edit_token?: string | null } } | null
        setEditToken(d?.data?.edit_token ?? null)
        setCorrigiendo(false)
        setStep('telegram')
      } else {
        const d = await res.json()
        setErrorForm(d.error ?? 'Error al registrar')
      }
    } finally {
      setLoading(false)
    }
  }

  if (tokenValido === null) {
    return <div style={s.center}><p style={{ color: '#6B5C90', fontFamily: 'Inter, sans-serif' }}>Verificando invitación…</p></div>
  }

  if (tokenValido === false) {
    return (
      <div style={s.center}>
        <div style={s.card}>
          <h2 style={s.h2}>Este enlace ya venció o no sirve</h2>
          <p style={{ color: '#6B5C90', marginTop: '8px' }}>Los enlaces de inscripción valen 3 días y se usan una sola vez. Escríbenos a <a href="mailto:hola@micompaz.com">hola@micompaz.com</a> y te enviamos uno nuevo.</p>
        </div>
      </div>
    )
  }

  if (step === 'telegram') {
    return (
      <div style={{ minHeight: '100vh', background: '#FDFAF6', fontFamily: 'Inter, sans-serif' }}>
        <BarraProgreso paso={4} />
        <div style={{ maxWidth: '520px', margin: '0 auto', padding: '40px 20px 80px' }}>
        <div style={{ ...s.card, maxWidth: '520px', textAlign: 'left' as const }}>
          <h2 style={s.h2}>¡Ya eres parte de Compaz, {form.nombre.split(' ')[0]}!</h2>
          <p style={{ color: '#6B5C90', marginTop: '8px', marginBottom: '16px', lineHeight: '1.7' }}>
            Tu perfil fue creado exitosamente. Falta un paso importante:
          </p>
          {editToken && (
            <p style={{ color: colors.textoMedio, fontSize: '14px', lineHeight: '1.6', margin: '0 0 16px' }}>
              ¿Te equivocaste en algún dato, por ejemplo el correo? El código de acceso llega a tu correo, así que debe estar bien escrito.{' '}
              <button type="button" onClick={() => { setCorrigiendo(true); setPaso(1); setStep('form') }} style={{ background: 'none', border: 'none', padding: 0, color: colors.naranjaOscuro, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '14px' }}>Corregir mis datos</button>
            </p>
          )}
          <p style={{ color: '#7A3A0A', fontWeight: 700, fontSize: '15px', background: '#FFF3E8', border: '2px solid #FF6B2B', borderRadius: '14px', padding: '14px 18px', margin: '0 0 16px' }}>
            Tu perfil aparece para los clientes cuando actives Telegram.
          </p>
          <div style={{ ...s.infoBox, marginBottom: '20px' }}>
            <ol style={{ paddingLeft: '20px', color: '#4A3B6B', lineHeight: '1.7', margin: 0 }}>
              <li>Toca el botón naranja para abrir el bot.</li>
              <li>Toca <strong>«Iniciar»</strong> y escribe tu nombre completo.</li>
              <li>Escribe el código de 6 dígitos que te llega a tu correo.</li>
            </ol>
            <p style={{ fontSize: '13px', color: '#6B5C90', margin: '12px 0 0' }}>
              ¿No tienes Telegram? Descárgalo para{' '}
              <a href="https://apps.apple.com/app/telegram-messenger/id686449807" target="_blank" rel="noopener noreferrer" style={{ color: '#2D1464', fontWeight: 700 }}>iPhone</a> o{' '}
              <a href="https://play.google.com/store/apps/details?id=org.telegram.messenger" target="_blank" rel="noopener noreferrer" style={{ color: '#2D1464', fontWeight: 700 }}>Android</a>.
            </p>
            <p style={{ fontSize: '13px', color: '#1A0A3C', fontWeight: 700, margin: '10px 0 0' }}>{AVISO_FRAUDE}</p>
          </div>

          <a href="https://t.me/CompazVisitasBot?start=onboarding" target="_blank" rel="noopener noreferrer" style={s.btnPrimary}>
            Abrir bot en Telegram
          </a>
        </div>
        </div>
      </div>
    )
  }

  if (paso === 0 && !corrigiendo) {
    return (
      <div style={{ minHeight: '100vh', background: colors.fondoCrudo, fontFamily: 'Inter, sans-serif' }}>
        <BarraProgreso paso={1} />
        <PantallaInicio vence={vence} onEmpezar={() => setPaso(1)} />
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: '#FDFAF6', fontFamily: 'Inter, sans-serif' }}>
      <BarraProgreso paso={Math.max(paso, 1)} />
      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '40px 20px 100px' }}>
        <h1 style={s.h1}>Bienvenido a Compaz</h1>
        {vence && <AvisoPlazo vence={vence} />}
        <p style={{ color: '#6B5C90', marginBottom: tieneBorrador ? '12px' : '32px', lineHeight: '1.6' }}>
          Completa tu perfil para recibir solicitudes. Mientras más datos llenes, más posibilidades tienes de ser habilitado en la plataforma.
        </p>
        {tieneBorrador && (
          <div style={{ background: '#EDE8FF', border: '2px solid rgba(45,20,100,0.2)', borderRadius: '12px', padding: '10px 16px', marginBottom: '32px', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: '#2D1464', fontWeight: 600 }}>
            Continuamos donde lo dejaste — tus datos están guardados en este dispositivo.
          </div>
        )}

        <form id="form-onboarding" noValidate onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>

          <div style={{ display: paso === 1 ? 'flex' : 'none', flexDirection: 'column', gap: '24px' }}>
          {/* Nombre */}
          <div>
            <label style={s.label}>Nombre completo *</label>
            <input required value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} style={s.input} placeholder="Tu nombre y apellido" />
          </div>

          {/* Email */}
          <div>
            <label style={s.label}>Correo electrónico *</label>
            <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} style={s.input} placeholder="tu@correo.com" />
            <p style={s.hint}>Aquí te llega el código para activar Telegram.</p>
          </div>

          {/* Teléfono */}
          <div>
            <label style={s.label}>Teléfono de WhatsApp *</label>
            <TelefonoVE etiqueta="Teléfono de WhatsApp" requerido valor={form.telefono} onChange={(v) => setForm({ ...form, telefono: v })} />
            <p style={s.hint}>Solo lo ve el equipo, nunca las familias.</p>
          </div>

          {/* Zonas — múltiples */}
          <div>
            <label style={s.label}>Zonas que puedes cubrir *</label>

            {/* Chips de zonas agregadas */}
            {zonas.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
                {zonas.map((z) => (
                  <span key={z} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#2D1464', color: 'white', borderRadius: '9999px', padding: '6px 6px 6px 14px', fontSize: '13px', fontWeight: 600 }}>
                    {z}
                    <button
                      type="button"
                      onClick={() => quitarZona(z)}
                      aria-label={`Quitar ${z}`}
                      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: '28px', height: '28px', background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: '50%', color: 'white', cursor: 'pointer', fontSize: '16px', fontWeight: 700, lineHeight: 1, flexShrink: 0 }}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', alignItems: 'end' }}>
              <div>
                <label style={{ ...s.label, fontSize: '12px', marginBottom: '4px' }}>Estado</label>
                <select value={estado} onChange={(e) => { setEstado(e.target.value); setMunicipio('') }} style={s.input}>
                  <option value="">Seleccionar…</option>
                  {Object.keys(ZONAS).sort().map((est) => (
                    <option key={est} value={est}>{est}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ ...s.label, fontSize: '12px', marginBottom: '4px' }}>Municipio</label>
                <select
                  value={municipio}
                  disabled={!estado}
                  onChange={(e) => {
                    const mun = e.target.value
                    if (!mun) return
                    setMunicipio(mun)
                    const nueva = `${estado} — ${mun}`
                    if (!zonas.includes(nueva)) setZonas((prev) => [...prev, nueva])
                    setMunicipio('')
                  }}
                  style={{ ...s.input, opacity: estado ? 1 : 0.5 }}
                >
                  <option value="">Seleccionar municipio…</option>
                  {(ZONAS[estado] ?? []).sort().map((mun) => (
                    <option key={mun} value={mun}>{mun}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Foto */}
          <div>
            <label style={s.label}>Foto de perfil</label>

            {/* Ejemplo visual foto */}
            <div style={{ display: 'flex', gap: '12px', marginBottom: '12px', marginTop: '8px' }}>
              <div style={{ flex: 1, background: 'white', border: '2px solid #D4EDDA', borderRadius: '12px', overflow: 'hidden' as const }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/ejemplo-foto-perfil.webp" alt="Ejemplo foto buena" style={{ width: '100%', maxHeight: '160px', objectFit: 'contain', display: 'block', background: '#f5f5f5' }} />
                <div style={{ padding: '8px 10px' }}>
                  <p style={{ fontSize: '11px', color: '#2E7D32', fontWeight: 700, margin: '0 0 2px' }}>Así sí</p>
                  <p style={{ fontSize: '11px', color: '#4A3B6B', margin: 0, lineHeight: '1.4' }}>Rostro centrado y buena luz</p>
                </div>
              </div>
              <div style={{ flex: 1, background: 'white', border: '2px solid #FFCDD2', borderRadius: '12px', overflow: 'hidden' as const }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/images/ejemplo-foto-perfil.webp" alt="Ejemplo foto mala" style={{ width: '100%', maxHeight: '160px', objectFit: 'contain', display: 'block', background: '#111', filter: 'brightness(0.25) contrast(0.8)' }} />
                <div style={{ padding: '8px 10px' }}>
                  <p style={{ fontSize: '11px', color: '#C62828', fontWeight: 700, margin: '0 0 2px' }}>Así no</p>
                  <p style={{ fontSize: '11px', color: '#4A3B6B', margin: 0, lineHeight: '1.4' }}>Oscura o sin ver la cara</p>
                </div>
              </div>
            </div>

            <div
              onClick={() => fotoRef.current?.click()}
              style={{
                border: '2px dashed rgba(45,20,100,0.3)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'center',
                cursor: 'pointer',
                background: 'white',
                marginTop: '8px',
              }}
            >
              {fotoPreview
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={fotoPreview} alt="preview" style={{ maxHeight: '160px', borderRadius: '12px', margin: '0 auto', display: 'block' }} />
                : <p style={{ color: '#6B5C90', fontSize: '14px', margin: 0 }}>Haz clic para subir tu foto (JPG, PNG)</p>
              }
            </div>
            <input ref={fotoRef} type="file" accept="image/*" style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                const reader = new FileReader()
                reader.onload = (ev) => setFotoPreview(ev.target?.result as string)
                reader.readAsDataURL(f)
              }}
            />
          </div>

          </div>

          <div style={{ display: paso === 2 ? 'flex' : 'none', flexDirection: 'column', gap: '24px' }}>
          {/* Descripción */}
          <div>
            <label style={s.label}>Sobre ti *</label>
            <p style={s.hint}>Cuéntanos quién eres y cualquier habilidad especial que tengas.</p>
            <textarea
              required
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              style={{ ...s.input, minHeight: '110px', resize: 'vertical' }}
              placeholder="Hablo inglés, soy profesor de yoga y tengo 5 años cuidando adultos mayores. Me gusta cocinar y conversar."
            />
          </div>

          {/* Servicios */}
          <div>
            <label style={s.label}>Servicios que ofreces *</label>
            <p style={s.hint}>Marca todos los que apliquen, con honestidad.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '12px' }}>
              {SERVICIOS_GRUPOS.map(({ grupo, items }) => (
                <div key={grupo}>
                  <p style={{ fontSize: '12px', fontWeight: 700, color: '#4A3B6B', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '8px' }}>{grupo}</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                    {items.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleServicio(item)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: '9999px',
                          border: `2px solid ${form.servicios.includes(item) ? '#FF6B2B' : 'rgba(45,20,100,0.2)'}`,
                          background: form.servicios.includes(item) ? '#FF6B2B' : 'white',
                          color: form.servicios.includes(item) ? 'white' : '#4A3B6B',
                          fontFamily: 'Inter, sans-serif',
                          fontSize: '13px',
                          cursor: 'pointer',
                          fontWeight: form.servicios.includes(item) ? 700 : 400,
                          transition: 'all 0.15s',
                        }}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Disponibilidad horaria */}
          <div>
            <label style={s.label}>¿Cuándo puedes recibir llamadas de presentación? *</label>
            <p style={s.hint}>Los clientes te llaman 20 minutos para conocerte. Deja libres <strong>al menos 2 horas por semana</strong>. Hora de Venezuela.</p>
            {(() => {
              const min = Math.round(horasLibresSemana(horarios) * 60)
              const meta = HORAS_MINIMAS_SEMANA * 60
              const fmt = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`)
              const listo = min >= meta
              return <p role="status" style={{ margin: '0 0 10px', fontSize: '14px', fontWeight: 700, color: listo ? colors.verdeOscuro : colors.textoMedio }}>{listo ? `Listo: ${fmt(min)}` : `Llevas ${fmt(min)} de ${fmt(meta)}`}</p>
            })()}

            {horarios.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '12px' }}>
                {horarios.map((h, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#EDE8FF', borderRadius: '10px', padding: '10px 14px' }}>
                    <span style={{ flex: 1, color: '#2D1464', fontWeight: 700, textTransform: 'capitalize', fontSize: '14px' }}>{h.dia}</span>
                    <span style={{ color: '#4A3B6B', fontSize: '13px' }}>{h.inicio} – {h.fin}</span>
                    <button type="button" onClick={() => quitarHorario(idx)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#6B5C90', fontSize: '18px', lineHeight: 1, padding: 0 }}>×</button>
                  </div>
                ))}
              </div>
            )}

            <p className="mb-2 text-sm font-bold text-morado-profundo">El servicio se presta en Venezuela: elige tus horas en hora de Venezuela.</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr auto', gap: '8px', alignItems: 'end' }}>
              <div>
                <label style={{ ...s.label, fontSize: '12px', marginBottom: '4px' }}>Día</label>
                <select value={horarioDia} onChange={(e) => setHorarioDia(e.target.value)} style={s.input}>
                  <option value="">Seleccionar…</option>
                  {DIAS_SEMANA.map((d) => (
                    <option key={d} value={d} style={{ textTransform: 'capitalize' }}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ ...s.label, fontSize: '12px', marginBottom: '4px' }}>Desde</label>
                <select value={horarioInicio} onChange={(e) => setHorarioInicio(e.target.value)} style={s.input}>
                  {BLOQUES_HORA.slice(0, -1).map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <div>
                <label style={{ ...s.label, fontSize: '12px', marginBottom: '4px' }}>Hasta</label>
                <select value={horarioFin} onChange={(e) => setHorarioFin(e.target.value)} style={s.input}>
                  {BLOQUES_HORA.filter((h) => h > horarioInicio).map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
              <button
                type="button"
                onClick={agregarHorario}
                disabled={!horarioDia || horarioInicio >= horarioFin}
                style={{ background: '#FF6B2B', color: 'white', border: 'none', borderRadius: '12px', padding: '12px 14px', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 700, fontSize: '14px', cursor: horarioDia ? 'pointer' : 'not-allowed', opacity: horarioDia ? 1 : 0.4, whiteSpace: 'nowrap' }}
              >
                + Agregar
              </button>
            </div>
            {horarioInicio < horarioFin && (
              <button
                type="button"
                onClick={aplicarATodos}
                style={{ marginTop: '8px', background: 'none', border: '2px solid rgba(45,20,100,0.25)', borderRadius: '10px', padding: '8px 14px', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 600, fontSize: '13px', color: '#4A3B6B', cursor: 'pointer' }}
              >
                Aplicar este horario a todos los días
              </button>
            )}
            {horarioError && (
              <p style={{ marginTop: '8px', color: '#B91C1C', fontSize: '13px', background: '#FEF2F2', border: '1px solid #FCA5A5', borderRadius: '8px', padding: '8px 12px', lineHeight: '1.5' }}>
                {horarioError}
              </p>
            )}
          </div>

          </div>

          {!corrigiendo && (
            <div style={{ display: paso === 3 ? 'flex' : 'none', flexDirection: 'column', gap: '22px' }}>
              <div>
                <p style={{ ...s.label, fontSize: '18px', marginBottom: '2px' }}>Verificación</p>
                <p style={s.hint}>Solo el equipo de Compaz los ve. Nunca salen en tu perfil.</p>
              </div>

              <div>
                <label style={s.label}>Número de cédula *</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select value={ver.cedula_tipo} onChange={(e) => setVer({ ...ver, cedula_tipo: e.target.value })} style={{ ...s.input, width: '72px', flexShrink: 0 }} aria-label="Tipo de cédula">
                    <option value="V">V</option>
                    <option value="E">E</option>
                  </select>
                  <input value={ver.cedula_numero} inputMode="numeric" maxLength={11} placeholder="12345678" autoComplete="off"
                    onChange={(e) => setVer({ ...ver, cedula_numero: e.target.value.replace(/[^\d.]/g, '') })} style={{ ...s.input, flex: 1, minWidth: 0 }} />
                </div>
              </div>

              <div>
                <label style={s.label}>Foto de tu cédula *</label>
                <p style={s.hint}>Sobre una mesa, con buena luz, sin flash ni reflejos. Que se lean todos los datos y no se corten las esquinas.</p>
                <EjemplosFotoDocumento tipo="cedula" />
                <SubidaDocumento simulado={preview} tipo="cedula" token={token} aceptaPdf={false} textoBoton="Subir foto" valor={docs.cedula} onChange={(v) => setDocs((d) => ({ ...d, cedula: v }))} />
              </div>

              <div>
                <label style={s.label}>Certificado de antecedentes penales *</label>
                <p style={s.hint}>Sube el PDF original, tal como lo descargaste. Si es una foto del papel: completo, derecho y legible. No sirven capturas.</p>
                <EjemplosFotoDocumento tipo="certificado" />
                <SubidaDocumento simulado={preview} tipo="antecedentes" token={token} aceptaPdf textoBoton="Subir PDF o foto" valor={docs.antecedentes} onChange={(v) => setDocs((d) => ({ ...d, antecedentes: v }))} />
              </div>

              <div>
                <label style={s.label}>Tus redes sociales</label>
                <p style={s.hint}>Deben ser públicas, para que podamos verlas. Si las pones, aumentan tus posibilidades de aprobación.</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <input value={ver.instagram} onChange={(e) => setVer({ ...ver, instagram: e.target.value })} style={s.input} placeholder="Instagram: instagram.com/tu_usuario" autoComplete="off" />
                  <input value={ver.facebook} onChange={(e) => setVer({ ...ver, facebook: e.target.value })} style={s.input} placeholder="Facebook: facebook.com/tu.usuario" autoComplete="off" />
                  <input value={ver.x} onChange={(e) => setVer({ ...ver, x: e.target.value })} style={s.input} placeholder="X: x.com/tu_usuario" autoComplete="off" />
                  <input value={ver.otra} onChange={(e) => setVer({ ...ver, otra: e.target.value })} style={s.input} placeholder="Otra red (TikTok, LinkedIn…): enlace a tu perfil" autoComplete="off" />
                </div>
              </div>

              <div>
                <label style={s.label}>2 referencias laborales recientes *</label>
                <p style={s.hint}>Personas con quienes trabajaste hace poco. Las llamaremos.</p>
                {ver.refs.map((r, i) => (
                  <div key={i} style={{ background: colors.blanco, border: `2px solid ${colors.borde}`, borderRadius: '12px', padding: '12px', marginBottom: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <p style={{ fontSize: '12px', fontWeight: 700, color: colors.textoMedio, margin: 0 }}>Referencia {i + 1}</p>
                    <input value={r.nombre} placeholder="Nombre de la persona" autoComplete="off" style={s.input}
                      onChange={(e) => setVer({ ...ver, refs: ver.refs.map((x, j) => j === i ? { ...x, nombre: e.target.value } : x) })} />
                    <TelefonoVE etiqueta={`Teléfono de la referencia ${i + 1}`} valor={r.telefono} onChange={(v) => setVer({ ...ver, refs: ver.refs.map((x, j) => j === i ? { ...x, telefono: v } : x) })} />
                    <input value={r.cargo} placeholder="Su cargo" autoComplete="off" style={s.input}
                      onChange={(e) => setVer({ ...ver, refs: ver.refs.map((x, j) => j === i ? { ...x, cargo: e.target.value } : x) })} />
                  </div>
                ))}
              </div>

              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', background: colors.fondoLavanda, borderRadius: '12px', padding: '14px', cursor: 'pointer' }}>
                <input type="checkbox" checked={ver.acepta} onChange={(e) => setVer({ ...ver, acepta: e.target.checked })} style={{ width: '20px', height: '20px', marginTop: '2px', flexShrink: 0, accentColor: colors.moradoMedio }} />
                <span style={{ fontSize: '13px', color: colors.textoOscuro, lineHeight: 1.6 }}>
                  Declaro que todos mis datos y documentos son verdaderos y acepto las consecuencias legales si no lo son.{' '}
                  <button type="button" onClick={(e) => { e.preventDefault(); setVerDeclaracion((v) => !v) }} style={{ background: 'none', border: 'none', padding: 0, color: colors.naranjaOscuro, fontWeight: 700, textDecoration: 'underline', cursor: 'pointer', fontSize: '13px' }}>
                    {verDeclaracion ? 'Ocultar' : 'Leer completa'}
                  </button>
                  {verDeclaracion && (
                    <span style={{ display: 'block', marginTop: '8px', color: colors.textoMedio }}>
                      {DECLARACION_TEXTO}
                    </span>
                  )}
                </span>
              </label>
            </div>
          )}
        </form>
      </div>

      {/* Botón sticky en el fondo */}
      <div style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        background: 'rgba(253,250,246,0.95)',
        backdropFilter: 'blur(8px)',
        borderTop: '1px solid rgba(45,20,100,0.12)',
        padding: '12px 20px',
        zIndex: 50,
      }}>
        <div style={{ maxWidth: '640px', margin: '0 auto' }}>
          {errorForm && (
            <p style={{ color: '#B91C1C', fontSize: '13px', fontWeight: 600, marginBottom: '8px', textAlign: 'center' as const }}>
              {errorForm}
            </p>
          )}
          <div style={{ display: 'flex', gap: '10px' }}>
            {paso > 1 && (
              <button type="button" onClick={() => { setErrorForm(null); setPaso(paso - 1) }} disabled={loading} style={{ ...s.btnPrimary, width: 'auto', flexShrink: 0, padding: '16px 22px', background: colors.blanco, color: colors.moradoMedio, border: `2px solid ${colors.moradoMedio}` }}>
                Atrás
              </button>
            )}
            <button
              form="form-onboarding"
              type="submit"
              disabled={loading}
              style={{ ...s.btnPrimary, opacity: loading ? 0.5 : 1, cursor: loading ? 'not-allowed' : 'pointer' }}
            >
              {loading ? (corrigiendo ? 'Guardando…' : 'Registrando…') : paso < ultimoPaso ? 'Siguiente' : corrigiendo ? 'Guardar los cambios → volver al paso 2' : 'Crear mi perfil'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function FormularioInscripcion({ vistaPrevia = false }: { vistaPrevia?: boolean }) {
  return (
    <Suspense fallback={<div style={s.center}><p style={{ color: '#6B5C90', fontFamily: 'Inter, sans-serif' }}>Cargando…</p></div>}>
      <OnboardingForm vistaPrevia={vistaPrevia} />
    </Suspense>
  )
}

// ── Estilos ───────────────────────────────────────────────────────────────────

const s = {
  center: { minHeight: '100vh', background: '#FDFAF6', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', fontFamily: 'Inter, sans-serif' } as React.CSSProperties,
  card: { background: 'white', border: '2px solid #E8E0D4', borderRadius: '24px', padding: '40px', textAlign: 'center' as const },
  nav: { background: '#1A0A3C', padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' } as React.CSSProperties,
  logo: { color: 'white', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '20px' } as React.CSSProperties,
  badge: { background: '#FF6B2B', color: 'white', borderRadius: '9999px', padding: '4px 12px', fontSize: '13px', fontWeight: 700, fontFamily: 'Bricolage Grotesque, sans-serif' } as React.CSSProperties,
  h1: { fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '28px', color: '#1A0A3C' } as React.CSSProperties,
  h2: { fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '22px', color: '#1A0A3C' } as React.CSSProperties,
  label: { display: 'block', fontWeight: 600, fontSize: '14px', color: '#1A0A3C', marginBottom: '6px' } as React.CSSProperties,
  hint: { color: '#6B5C90', fontSize: '13px', marginBottom: '10px', lineHeight: '1.5', marginTop: '2px' } as React.CSSProperties,
  input: { width: '100%', border: '2px solid rgba(45,20,100,0.2)', borderRadius: '12px', padding: '12px 14px', fontFamily: 'Inter, sans-serif', fontSize: '16px', color: '#1A0A3C', background: 'white', boxSizing: 'border-box' as const, outline: 'none' },
  btnPrimary: { display: 'block', width: '100%', background: '#FF6B2B', color: 'white', border: 'none', borderRadius: '9999px', padding: '16px', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '16px', cursor: 'pointer', textDecoration: 'none', textAlign: 'center' as const } as React.CSSProperties,
  infoBox: { background: '#F5F0FF', border: '2px solid rgba(45,20,100,0.15)', borderRadius: '16px', padding: '20px', marginBottom: '24px', textAlign: 'left' as const } as React.CSSProperties,
  code: { background: '#1A0A3C', color: 'white', borderRadius: '6px', padding: '2px 8px', fontFamily: 'monospace', fontSize: '14px' } as React.CSSProperties,
}
