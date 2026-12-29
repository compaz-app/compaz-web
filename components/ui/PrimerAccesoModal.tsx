'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ZONAS_MUNICIPIOS } from '@/lib/venezuela'
import { PAISES_FRECUENTES, OTROS_PAISES } from '@/lib/paises'
import { PARENTESCOS } from '@/lib/ficha-opciones'

export default function PrimerAccesoModal() {
  const router = useRouter()
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [terminos, setTerminos] = useState<{ provisional: boolean; consentimiento: string; puntos: string[] } | null>(null)
  const [acepto, setAcepto] = useState(false)
  const [lugarPrivado, setLugarPrivado] = useState<boolean | null>(null)
  const [sinNadie, setSinNadie] = useState(false)
  const [personas, setPersonas] = useState('')
  useEffect(() => {
    fetch('/api/usuario/ficha').then((r) => r.json()).then((d) => {
      if (!d.ok) return
      setTerminos(d.data)
      // Lo que ya escribió al registrarse llega puesto; no pisa lo que esté escribiendo ahora.
      const p = d.data.previos
      if (p) setForm((f) => ({ ...f, telefono: f.telefono || p.telefono, zona_estado: f.zona_estado || p.zona_estado, zona_municipio: f.zona_estado ? f.zona_municipio : p.zona_municipio }))
    }).catch(() => {})
  }, [])
  const [form, setForm] = useState({
    pais: '',
    parentesco: '',
    telefono: '',
    familiar_nombre: '',
    familiar_edad: '',
    familiar_condicion: '',
    familiar_notas: '',
    zona_estado: '',
    zona_municipio: '',
  })

  function set(field: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    if (!form.familiar_nombre.trim()) {
      setError('El nombre del familiar es obligatorio.')
      return
    }
    if (!acepto) { setError('Para continuar tienes que aceptar los términos.'); return }
    if (lugarPrivado === null) { setError('Dinos dónde será la visita.'); return }
    setCargando(true)
    setError(null)
    try {
      const res = await fetch('/api/usuario/ficha', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acepto,
          pais: form.pais,
          parentesco: form.parentesco,
          lugar_privado: lugarPrivado,
          ficha_sin_nadie: lugarPrivado ? sinNadie : null,
          ficha_personas: lugarPrivado && !sinNadie ? personas : null,
          telefono: form.telefono,
          familiar_nombre: form.familiar_nombre,
          familiar_edad: form.familiar_edad ? Number(form.familiar_edad) : null,
          familiar_condicion: form.familiar_condicion,
          familiar_notas: form.familiar_notas,
          zona: form.zona_estado && form.zona_municipio
            ? `${form.zona_estado} — ${form.zona_municipio}`
            : form.zona_estado || null,
        }),
      })
      if (res.ok) {
        router.refresh()
      } else {
        const d = await res.json()
        setError(d.error ?? 'No pudimos guardar. Inténtalo de nuevo.')
      }
    } finally {
      setCargando(false)
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(26,10,60,0.7)', zIndex: 9999, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: '20px', overflowY: 'auto' }}>
      <div style={{ background: 'white', borderRadius: '24px', padding: '36px 32px', maxWidth: '520px', width: '100%', boxShadow: '0 24px 80px rgba(0,0,0,0.25)', marginTop: 'auto', marginBottom: 'auto' }}>
        <h2 style={{ fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 900, fontSize: '22px', color: '#1A0A3C', margin: '0 0 6px' }}>
          Antes de continuar
        </h2>
        <p style={{ color: '#6B5C90', fontSize: '14px', lineHeight: 1.6, margin: '0 0 28px' }}>
          Necesitamos algunos datos para que tu compita pueda prepararse. Tu teléfono solo lo veremos nosotros — el compita no lo recibirá.
        </p>

        <form onSubmit={guardar}>
          <Section title="Tus datos de contacto">
            <Field label="Tu teléfono / WhatsApp" hint="Solo Compaz lo verá, el compita no">
              <input
                type="tel"
                value={form.telefono}
                onChange={(e) => set('telefono', e.target.value)}
                placeholder="+58 412 000 0000"
                style={inputStyle}
              />
            </Field>
          </Section>

          <Section title="Tus datos">
            <p style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#991B1B', lineHeight: 1.5 }}>Estos datos solo se escriben aquí. Compaz nunca te los pedirá por teléfono ni por mensaje.</p>
            <Field label="País donde vives" required>
              <select value={form.pais} onChange={(e) => set('pais', e.target.value)} required style={inputStyle}>
                <option value="">Elige un país…</option>
                <optgroup label="Más comunes">{PAISES_FRECUENTES.map((p) => <option key={p} value={p}>{p}</option>)}</optgroup>
                <optgroup label="Otros">{OTROS_PAISES.map((p) => <option key={p} value={p}>{p}</option>)}<option value="Otro país">Otro país</option></optgroup>
              </select>
            </Field>
            <Field label="¿Qué eres de tu familiar?" required>
              <select value={form.parentesco} onChange={(e) => set('parentesco', e.target.value)} required style={inputStyle}>
                <option value="">Elige una opción…</option>
                {PARENTESCOS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </Field>
          </Section>

          <Section title="Zona donde está tu familiar">
            <Field label="Estado" required>
              <select
                value={form.zona_estado}
                onChange={(e) => setForm((f) => ({ ...f, zona_estado: e.target.value, zona_municipio: '' }))}
                style={inputStyle}
                required
              >
                <option value="">Selecciona un estado…</option>
                {Object.keys(ZONAS_MUNICIPIOS).sort().map((est) => (
                  <option key={est} value={est}>{est}</option>
                ))}
              </select>
            </Field>
            <Field label="Municipio" required>
              <select
                value={form.zona_municipio}
                onChange={(e) => set('zona_municipio', e.target.value)}
                style={{ ...inputStyle, opacity: form.zona_estado ? 1 : 0.4 }}
                disabled={!form.zona_estado}
                required
              >
                <option value="">Selecciona un municipio…</option>
                {(ZONAS_MUNICIPIOS[form.zona_estado] ?? []).sort().map((municipio) => (
                  <option key={municipio} value={municipio}>{municipio}</option>
                ))}
              </select>
            </Field>
          </Section>

          <Section title="Sobre TU FAMILIAR">
            <div style={{ background: '#FFF3E8', border: '2px solid #FFD0B5', borderRadius: '12px', padding: '12px 16px', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
              <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#7C3A00' }}>
                Lo que sigue es sobre <strong>TU FAMILIAR</strong> — la persona que recibirá el cuidado.<br />
                <strong>No pongas tus propios datos aquí.</strong>
              </p>
            </div>
            <Field label="Nombre completo de TU FAMILIAR" required>
              <input
                type="text"
                value={form.familiar_nombre}
                onChange={(e) => set('familiar_nombre', e.target.value)}
                placeholder="Ej: tu mamá, tu papá, tu abuelo…"
                maxLength={120}
                required
                style={inputStyle}
              />
            </Field>
            <Field label="Edad de TU FAMILIAR">
              <input
                type="number"
                value={form.familiar_edad}
                onChange={(e) => set('familiar_edad', e.target.value)}
                placeholder="Ej: 78"
                min={1}
                max={120}
                style={{ ...inputStyle, width: '120px' }}
              />
            </Field>
            <Field label="Condición o diagnóstico de TU FAMILIAR">
              <input
                type="text"
                value={form.familiar_condicion}
                onChange={(e) => set('familiar_condicion', e.target.value)}
                placeholder="Ej: Alzheimer leve, movilidad reducida"
                maxLength={200}
                style={inputStyle}
              />
            </Field>
            <Field label="Notas sobre TU FAMILIAR" hint="Rutinas, preferencias, lo que el compita debería saber">
              <textarea
                value={form.familiar_notas}
                onChange={(e) => set('familiar_notas', e.target.value)}
                placeholder="Ej: Le gusta caminar en las mañanas, necesita ayuda para bañarse…"
                maxLength={800}
                rows={4}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </Field>
          </Section>

          <Section title="Dónde será la visita">
            <Field label="¿La visita será en la casa de tu familiar o en otra vivienda?" required>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {[true, false].map((v) => (
                  <button key={String(v)} type="button" onClick={() => setLugarPrivado(v)} aria-pressed={lugarPrivado === v}
                    style={{ width: '100%', padding: '0 14px', minHeight: '44px', borderRadius: '9999px', fontWeight: 700, cursor: 'pointer', border: '2px solid #E8E0D4', background: lugarPrivado === v ? '#2D1464' : 'white', color: lugarPrivado === v ? 'white' : '#1A0A3C' }}>
                    {v ? 'Sí, en una casa o apartamento' : 'No, en un lugar público (calle, iglesia, local)'}
                  </button>
                ))}
              </div>
            </Field>
            {lugarPrivado && (
              <>
                <p style={{ margin: 0, fontSize: '13px', lineHeight: 1.6, color: '#4A3B6B' }}>
                  El compita entrará a la casa, así que por su seguridad necesita saber a quién va a encontrar.
                </p>
                {!sinNadie && (
                  <Field label="¿Quién más estará en la casa durante la visita?" hint="Nombre de cada persona, sin contar a tu familiar" required>
                    <input type="text" value={personas} onChange={(e) => setPersonas(e.target.value)} maxLength={300} style={inputStyle} />
                  </Field>
                )}
                <button type="button" onClick={() => setSinNadie((s) => !s)} aria-pressed={sinNadie}
                  style={{ minHeight: '44px', borderRadius: '12px', fontWeight: 700, cursor: 'pointer', border: '2px solid #E8E0D4', background: sinNadie ? '#2D1464' : 'white', color: sinNadie ? 'white' : '#1A0A3C', padding: '0 14px' }}>
                  Nadie más, mi familiar estará solo
                </button>
              </>
            )}
          </Section>

          <Section title="Términos">
            {terminos && (
              <>
                <details style={{ background: '#F5F0E8', borderRadius: '12px', padding: '12px 14px', fontSize: '13px', color: '#4A3B6B' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Leer los términos</summary>
                  <ol style={{ margin: '8px 0 0', paddingLeft: '18px', lineHeight: 1.6 }}>{terminos.puntos.map((p) => <li key={p}>{p}</li>)}</ol>
                </details>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', fontSize: '14px', lineHeight: 1.5, color: '#1A0A3C', cursor: 'pointer' }}>
                  <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} style={{ width: '22px', height: '22px', flexShrink: 0, marginTop: '2px' }} />
                  <span>{terminos.consentimiento}</span>
                </label>
              </>
            )}
          </Section>

          {error && (
            <p style={{ color: '#DC2626', fontSize: '13px', marginTop: '8px', marginBottom: '4px' }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={cargando || !acepto}
            style={{ marginTop: '24px', width: '100%', background: '#FF6B2B', color: 'white', border: 'none', borderRadius: '9999px', padding: '16px', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 900, fontSize: '16px', cursor: cargando ? 'not-allowed' : 'pointer', opacity: cargando ? 0.7 : 1 }}
          >
            {cargando ? 'Guardando…' : 'Continuar →'}
          </button>
        </form>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: '24px' }}>
      <p style={{ fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 800, fontSize: '13px', color: '#9B8AB8', textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 14px' }}>{title}</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>{children}</div>
    </div>
  )
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label style={{ display: 'block', fontFamily: 'Bricolage Grotesque, sans-serif', fontWeight: 700, fontSize: '13px', color: '#4A3B6B', marginBottom: '6px' }}>
        {label}{required && <span style={{ color: '#DC2626', marginLeft: '3px' }}>*</span>}
        {hint && <span style={{ fontWeight: 400, color: '#9B8AB8', marginLeft: '6px', fontSize: '12px' }}>{hint}</span>}
      </label>
      {children}
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  borderRadius: '12px',
  border: '2px solid #E8E0D4',
  padding: '11px 14px',
  fontSize: '14px',
  fontFamily: 'Inter, sans-serif',
  color: '#1A0A3C',
  outline: 'none',
  boxSizing: 'border-box',
  background: 'white',
}
