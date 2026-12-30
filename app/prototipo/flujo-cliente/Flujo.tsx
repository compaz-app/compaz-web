'use client'

// Prototipo del flujo corto del cliente (propuesta de Luis con correcciones). Datos falsos: no guarda ni envía nada.
import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import Boton from '@/components/ui/base/Boton'
import PerfilPublicoCompita from '@/components/ui/PerfilPublicoCompita'
import type { Compita } from '@/types'
import { ZONAS_MUNICIPIOS } from '@/lib/venezuela'

const PASOS = ['Qué necesitas', 'Compita y hora', 'Confirmación', 'Pago', 'Mi visita']
const COMPITAS = [
  { nombre: 'Mateo', bio: 'Me gusta conversar, caminar sin apuro y escuchar historias.', foto: '/images/compa-jose.jpg', que: 'Compañía y paseos', horas: ['8:00 a. m.', '9:00 a. m.', '10:00 a. m.', '11:00 a. m.', '11:30 a. m.', '1:00 p. m.', '2:00 p. m.', '3:00 p. m.', '4:00 p. m.', '5:00 p. m.'] },
  { nombre: 'Gabriel', bio: 'Soy ordenado y puntual. Ayudo con diligencias y acompaño a consultas.', foto: '/images/compa-carlos.jpg', que: 'Compañía y diligencias', horas: ['12:00 p. m.', '4:00 p. m.'] },
  { nombre: 'Andrea', bio: 'Disfruto las tardes tranquilas, los juegos de mesa y salir a caminar.', foto: '/images/compa-mujer1.jpg', que: 'Compañía y paseos', horas: ['9:00 a. m.', '2:00 p. m.'] },
  { nombre: 'Samuel', bio: 'Conozco bien la zona y resuelvo mandados con paciencia.', foto: '/images/compa-hombre5.jpg', que: 'Diligencias y paseos', horas: ['10:30 a. m.', '5:00 p. m.'] },
]
const DIAS = ['Jueves 7 de enero', 'Viernes 8 de enero', 'Sábado 9 de enero']
const hhmm = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'a. m.' : 'p. m.'}`
/** Horas de inicio posibles ese día según la disponibilidad que el compita registró (la visita dura mínimo 1 hora). */
function horasDelDia(c: Compita, dia: string) {
  const nombre = dia.split(' ')[0].toLowerCase()
  const horas = new Set<number>()
  for (const b of c.horarios_disponibles ?? []) {
    if (b.dia !== nombre) continue
    for (let h = parseInt(b.inicio, 10); h < parseInt(b.fin, 10); h++) horas.add(h)
  }
  return [...horas].sort((a, b) => a - b).map(hhmm)
}
/** Solo los municipios registrados («Estado — Municipio»), con el elegido primero. Lo demás que venga suelto (ciudad, estado) no es un municipio. */
function zonasCortas(zona: string, elegida: string) {
  const partes = zona.split(',').map((z) => z.trim())
  if (zona.length === 100) partes.pop() // guardada antes del arreglo: se cortó a 100 letras y el último trozo está incompleto
  const municipios = partes.filter((z) => z.includes('—')).map((z) => z.split('—').pop()!.trim())
  const nombres = [...new Set(municipios.length ? municipios : partes.filter(Boolean))]
  nombres.sort((a, b) => Number(b === elegida) - Number(a === elegida))
  return nombres.length > 3 ? `${nombres.slice(0, 3).join(', ')} y ${nombres.length - 3} más` : nombres.join(', ')
}
const LINEA = ['Visita programada', 'Tu compita va en camino', 'Llegó: compara su foto', 'Visita en curso', 'Reporte listo']
const campo = 'min-h-12 w-full rounded-xl border-2 border-borde bg-blanco px-3 text-base font-bold'
const tarjeta = 'rounded-2xl border border-borde bg-blanco p-4'

function Opciones({ valor, opciones, onChange }: { valor: string; opciones: string[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button key={o} type="button" aria-pressed={valor === o} onClick={() => onChange(o)} className={`min-h-11 rounded-xl border-2 px-4 text-base font-bold ${valor === o ? 'border-morado-medio bg-morado-medio text-blanco' : 'border-borde bg-blanco text-morado-medio'}`}>{o}</button>
      ))}
    </div>
  )
}

function Campo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return <label className="grid gap-1 text-base font-extrabold text-morado-profundo">{titulo}{children}</label>
}

function Pasos({ reales }: { reales: Compita[] }) {
  const router = useRouter()
  const paso = Math.min(5, Math.max(1, Number(useSearchParams().get('paso')) || 1))
  const ir = (n: number) => { router.push(`?paso=${n}`); window.scrollTo(0, 0) }
  const [quien, setQuien] = useState('Mi mamá')
  const [estado, setEstado] = useState('Miranda')
  const [zona, setZona] = useState('Chacao')
  const [que, setQue] = useState('Compañía')
  const [apoyo, setApoyo] = useState('No')
  const [dia, setDia] = useState('Jueves 7 de enero')
  const [compita, setCompita] = useState('')
  const [hora, setHora] = useState('')
  const [llamada, setLlamada] = useState(true)
  const [correo, setCorreo] = useState('')
  const [sinRespuesta, setSinRespuesta] = useState(false)
  const [plan, setPlan] = useState<'visita' | 'plan'>('visita')
  const [datos, setDatos] = useState({ nombre: '', direccion: '', casa: '', emergencia: '' })
  const [acepto, setAcepto] = useState(false)
  const [enviado, setEnviado] = useState(false)
  const [avance, setAvance] = useState(0)
  const [encargo, setEncargo] = useState('')
  const [viendo, setViendo] = useState('')
  // Con sesión: los compitas de la base. Sin sesión: las muestras.
  const lista = reales.length
    ? reales.map((c) => ({ nombre: c.nombre, foto: c.foto_url ?? '', verificado: c.verificado, que: (c.servicios ?? []).slice(0, 2).join(' · '), horas: horasDelDia(c, dia), real: c }))
        .sort((a, b) => Number(!!b.horas.length) - Number(!!a.horas.length) || Number(!!b.real.zona?.includes(zona)) - Number(!!a.real.zona?.includes(zona)))
    : COMPITAS.map((c) => ({ ...c, verificado: true, real: null as Compita | null }))
  const perfil = lista.find((c) => c.nombre === viendo)
  // Un mandado es una diligencia: no pregunta por salud ni ofrece videollamada o plan.
  const mandado = que === 'Mandado'
  const precio = mandado || plan === 'visita' ? 22 : 140
  const faltan = !datos.nombre || !datos.direccion || !acepto || (!mandado && (!datos.casa || !datos.emergencia))

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pb-16 pt-4">
      <div>
        <div className="flex gap-1">{PASOS.map((p, i) => <div key={p} className={`h-1.5 flex-1 rounded-full ${i < paso ? 'bg-naranja' : 'bg-borde'}`} />)}</div>
        <p className="mt-1 text-sm font-bold text-morado-sutil">Paso {paso} de 5: {PASOS[paso - 1]}</p>
      </div>

      {paso === 1 && (<>
        <h1 className="text-2xl font-extrabold text-morado-profundo">¿Qué necesitas?</h1>
        <p className="text-base text-morado-claro">Todavía no necesitas crear una cuenta.</p>
        <Opciones valor={que} opciones={['Compañía', 'Paseo', 'Mandado']} onChange={setQue} />
        {mandado ? (<>
          <Campo titulo="¿Cuál es el mandado?"><textarea className={`${campo} py-2`} rows={3} placeholder="Ej: buscar unas medicinas en la farmacia" value={encargo} onChange={(e) => setEncargo(e.target.value)} /></Campo>
          <div className="rounded-2xl bg-fondo-lavanda p-4 text-base text-morado-profundo">
            <p><b>$22 hasta 1 hora</b> (es el mínimo).</p>
            <p>Extra: $5,50 cada 15 min, si tú lo apruebas. Compras aparte.</p>
          </div>
        </>) : (<>
          <Campo titulo="¿A quién acompañamos?"><select className={campo} value={quien} onChange={(e) => setQuien(e.target.value)}>{['Mi mamá', 'Mi papá', 'Mi abuela', 'Mi abuelo', 'Otro familiar'].map((x) => <option key={x}>{x}</option>)}</select></Campo>
          <div className="grid gap-1"><span className="text-base font-extrabold text-morado-profundo">¿Necesita ayuda para moverse o tiene alguna condición?</span><Opciones valor={apoyo} opciones={['No', 'Sí']} onChange={setApoyo} /></div>
        </>)}
        <Campo titulo={mandado ? '¿En qué estado es?' : '¿En qué estado vive?'}><select className={campo} value={estado} onChange={(e) => { setEstado(e.target.value); setZona('') }}>{Object.keys(ZONAS_MUNICIPIOS).sort((a, b) => a.localeCompare(b)).map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Campo titulo="Municipio"><select className={campo} value={zona} onChange={(e) => setZona(e.target.value)}><option value="">Elige un municipio</option>{[...ZONAS_MUNICIPIOS[estado]].sort((a, b) => a.localeCompare(b)).map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Campo titulo="¿Qué día?"><select className={campo} value={dia} onChange={(e) => { setDia(e.target.value); setHora('') }}>{DIAS.map((x) => <option key={x}>{x}</option>)}</select></Campo>
        <Boton info="Muestra los compitas verificados que cubren esa zona." disabled={!zona || (mandado && !encargo.trim())} onClick={() => ir(2)}>Ver compitas disponibles</Boton>
      </>)}

      {paso === 2 && (<>
        <h1 className="text-2xl font-extrabold text-morado-profundo">Elige a tu compita</h1>
        <p className="text-base text-morado-claro">{zona}, {dia.toLowerCase()}. Horas de Venezuela. {reales.length ? '' : 'Compitas de muestra.'}</p>
        <div className="grid grid-cols-2 gap-3">
          {lista.map((c) => (
            <div key={c.nombre} className={`flex flex-col overflow-hidden rounded-2xl border-2 bg-blanco ${compita === c.nombre ? 'border-morado-medio' : 'border-borde'}`}>
            <button type="button" aria-pressed={compita === c.nombre} onClick={() => { if (compita !== c.nombre) setHora(''); setCompita(c.nombre) }} className="flex grow flex-col text-left">
              {c.foto
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={c.foto} alt={`Foto de ${c.nombre}`} className="aspect-square w-full object-cover object-[center_25%]" />
                  : <span className="flex aspect-square w-full items-center justify-center bg-fondo-lavanda text-4xl font-extrabold text-morado-medio">{c.nombre[0]}</span>}
              <span className="block p-2">
                <span className="block min-h-12 text-base font-extrabold text-morado-profundo">{c.nombre}</span>
                {c.verificado && <span className="block text-sm font-bold text-verde-oscuro">Verificado</span>}
                  {c.real && <span className="block text-sm text-morado-sutil">{c.real.total_ratings > 0 && c.real.rating_promedio != null ? `★ ${c.real.rating_promedio.toFixed(1)}, ` : ''}{c.real.visitas_realizadas} visitas</span>}
                  {c.real?.zona && <span className="block text-sm text-morado-claro"><b className="text-morado-medio">{zona && c.real.zona.includes(zona) ? `Cubre ${zona}. ` : ''}Zonas:</b> {zonasCortas(c.real.zona, zona)}</span>}
                <span className="block text-sm text-morado-claro">{c.que}</span>
              </span>
            </button>
              {c.horas.length === 0 ? <p className="px-2 pb-2 text-sm font-bold text-morado-sutil">No atiende ese día.</p> : (
                <label className="grid gap-1 px-2 pb-2 text-sm font-extrabold text-morado-profundo">{mandado ? '¿A qué hora el mandado?' : '¿A qué hora la visita?'}
                  <select className={campo} value={compita === c.nombre ? hora : ''} onChange={(e) => { setCompita(c.nombre); setHora(e.target.value) }}>
                    <option value="">Elegir</option>
                    {c.horas.map((h) => <option key={h}>{h}</option>)}
                  </select>
                </label>
              )}
              <button type="button" onClick={() => setViendo(c.nombre)} className="min-h-11 border-t-2 border-borde text-sm font-bold text-morado-medio underline">Ver perfil</button>
            </div>
          ))}
        </div>
        {perfil && (
          <div role="dialog" aria-modal="true" aria-label={`Perfil de ${perfil.nombre}`} className="fixed inset-0 !m-0 z-[1000] overflow-y-auto bg-blanco">
            <div className="mx-auto max-w-md space-y-3 p-4">
              {perfil.foto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={perfil.foto} alt={`Foto de ${perfil.nombre}`} className="max-h-[45vh] w-full rounded-2xl object-cover object-[center_20%]" />
              )}
              {perfil.real ? <PerfilPublicoCompita compita={perfil.real} sinFoto={!!perfil.foto} /> : (<>
                <h2 className="text-2xl font-extrabold text-morado-profundo">{perfil.nombre}</h2>
                <p className="text-base font-bold text-verde-oscuro">Identidad y antecedentes verificados</p>
                <p className="text-base text-morado-claro">{perfil.que}. Atiende en {zona}.</p>
              </>)}
              <section className="space-y-2 rounded-2xl border-2 border-morado-medio p-4">
                <h3 className="text-lg font-extrabold text-morado-profundo">{mandado ? 'Pide el mandado a' : 'Reserva tu visita con'} {perfil.nombre}</h3>
                <p className="text-base text-morado-claro">{dia}, hora de Venezuela. Todavía no pagas nada.</p>
                {perfil.horas.length === 0 ? <p className="text-base font-bold text-morado-profundo">No atiende ese día.</p> : (<>
                  <Campo titulo={mandado ? '¿A qué hora empieza el mandado?' : '¿A qué hora empieza la visita?'}><select className={campo} value={compita === perfil.nombre ? hora : ''} onChange={(e) => { setCompita(perfil.nombre); setHora(e.target.value) }}><option value="">Elige la hora</option>{perfil.horas.map((h) => <option key={h}>{h}</option>)}</select></Campo>
                  <Boton info="Guarda esta hora y te lleva a poner tu correo para pedirla." disabled={compita !== perfil.nombre || !hora} onClick={() => { setViendo(''); setTimeout(() => document.getElementById('pedir')?.scrollIntoView({ behavior: 'smooth' }), 50) }}>Seguir con esta hora</Boton>
                </>)}
              </section>
              <Boton variante="secundario" info="Cierra el perfil sin cambiar lo que ya elegiste." onClick={() => setViendo('')}>Volver a la lista</Boton>
            </div>
          </div>
        )}
        {!mandado && <label className="flex gap-3 rounded-2xl bg-fondo-lavanda p-4 text-base text-morado-profundo"><input type="checkbox" className="mt-1 size-5" checked={llamada} onChange={(e) => setLlamada(e.target.checked)} /><span><b>Quiero conocerlo antes por videollamada</b> (recomendado la primera vez, es gratis y dura 20 minutos)</span></label>}
        <div id="pedir" />
        <Campo titulo="Tu correo, para avisarte"><input type="email" className={campo} placeholder="tu@correo.com" value={correo} onChange={(e) => setCorreo(e.target.value)} /></Campo>
        <Boton info="Le pide la hora al compita. No se paga nada todavía." disabled={!hora || !correo.includes('@')} onClick={() => { setSinRespuesta(false); ir(3) }}>Pedir esta hora</Boton>
      </>)}

      {paso === 3 && (<>
        <h1 className="text-2xl font-extrabold text-morado-profundo">{sinRespuesta ? `${compita} no pudo responder` : `Esperando que ${compita} confirme`}</h1>
        <div className={tarjeta}>
          <p className="text-lg font-extrabold text-morado-profundo">{dia}, {hora || '10:00 a. m.'}</p>
          <p className="text-base text-morado-claro">{sinRespuesta ? 'No pagaste nada. Elige otro compita u otra hora.' : `Tiene hasta 4 horas. No te quedes esperando: te escribimos a ${correo || 'tu correo'}.`}</p>
        </div>
        {sinRespuesta ? <Boton info="Vuelve a la lista de compitas sin perder lo que ya elegiste." onClick={() => { setHora(''); ir(2) }}>Elegir otro compita</Boton> : (<>
          <p className="text-sm font-bold text-morado-sutil">Solo para probar:</p>
          <Boton variante="secundario" info="Simula que el compita acepta la hora." onClick={() => ir(4)}>Simular: confirma</Boton>
          <Boton variante="secundario" info="Simula que pasa el plazo sin respuesta." onClick={() => setSinRespuesta(true)}>Simular: no responde</Boton>
        </>)}
      </>)}

      {paso === 4 && !enviado && (<>
        <h1 className="text-2xl font-extrabold text-morado-profundo">{compita} confirmó. Último paso</h1>
        {llamada && !mandado && <p className="rounded-2xl bg-fondo-lavanda p-4 text-base text-morado-profundo">Antes de pagar harán la videollamada. Te llega el enlace por correo.</p>}
        <Campo titulo={mandado ? '¿Quién recibe o entrega?' : 'Nombre de tu familiar'}><input className={campo} value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} /></Campo>
        <Campo titulo={mandado ? '¿Dónde se entrega?' : 'Dirección de la visita'}><input className={campo} value={datos.direccion} onChange={(e) => setDatos({ ...datos, direccion: e.target.value })} /></Campo>
        {!mandado && <><Campo titulo="¿Quién más estará en casa?"><input className={campo} placeholder="Nadie, o quién" value={datos.casa} onChange={(e) => setDatos({ ...datos, casa: e.target.value })} /></Campo>
        <Campo titulo="Contacto de emergencia"><input className={campo} placeholder="Nombre y teléfono" value={datos.emergencia} onChange={(e) => setDatos({ ...datos, emergencia: e.target.value })} /></Campo></>}
        {mandado ? <p className="text-lg font-extrabold text-morado-profundo">Mandado: $22</p> : <div className="grid gap-2">
          {([['visita', 'Una visita de 1 hora', '$22'], ['plan', 'Compañía Plus: 4 visitas de 2 horas al mes', '$140']] as const).map(([id, t, p]) => (
            <button key={id} type="button" aria-pressed={plan === id} onClick={() => setPlan(id)} className={`flex min-h-16 items-center justify-between gap-3 rounded-2xl border-2 bg-blanco p-4 text-left ${plan === id ? 'border-naranja' : 'border-borde'}`}><b className="text-base text-morado-profundo">{t}</b><b className="text-xl text-morado-profundo">{p}</b></button>
          ))}
        </div>}
        <label className="flex gap-3 text-base text-morado-claro"><input type="checkbox" className="mt-1 size-5" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} /><span>Leí y acepto el contrato del servicio{mandado ? ' para mandados' : ''}.</span></label>
        <Boton info="Muestra los datos de Zelle y la referencia para pagar." disabled={faltan} onClick={() => setEnviado(true)}>Ver datos para pagar ${precio}</Boton>
      </>)}

      {paso === 4 && enviado && (<>
        <h1 className="text-2xl font-extrabold text-morado-profundo">Paga ${precio} por Zelle</h1>
        <div className={tarjeta}><p className="text-base text-morado-claro">Correo de Zelle de ejemplo: pagos@ejemplo.test</p><p className="text-base text-morado-claro">Escribe esta referencia: <b>CPZ-1234</b></p><p className="mt-2 text-base text-morado-claro">El equipo confirma el pago en unas horas y te avisamos por correo.</p></div>
        <Boton variante="secundario" info="Simula que el equipo confirmó el pago." onClick={() => { setAvance(0); ir(5) }}>Simular: pago confirmado</Boton>
      </>)}

      {paso === 5 && (<>
        <h1 className="text-2xl font-extrabold text-morado-profundo">{mandado ? 'Mi mandado' : 'Mi visita'}</h1>
        <div className={tarjeta}><p className="text-lg font-extrabold text-verde-oscuro">{mandado ? 'Tu mandado está confirmado' : 'Tu visita está confirmada'}</p><p className="text-base text-morado-claro">{dia}, {hora || '10:00 a. m.'}</p><p className="text-base text-morado-claro">{mandado ? `${compita} hará tu mandado: ${encargo || 'sin detalle'}.` : `${compita} acompañará a ${quien.toLowerCase().replace('mi ', 'tu ')}.`}</p></div>
        <ol className="space-y-2">
          {(mandado ? ['Mandado programado', 'Tu compita salió', 'Haciendo el mandado', 'Entregado', 'Comprobante listo'] : LINEA).map((l, i) => <li key={l} className={`flex items-center gap-3 rounded-xl p-3 text-base ${i === avance ? 'bg-morado-profundo font-extrabold text-blanco' : i < avance ? 'text-verde-oscuro' : 'text-morado-sutil'}`}><span aria-hidden className="font-extrabold">{i < avance ? '✓' : i + 1}</span>{l}</li>)}
        </ol>
        {avance < LINEA.length - 1
          ? <Boton variante="secundario" info="Simula lo siguiente que pasa en la visita." onClick={() => setAvance(avance + 1)}>Simular: siguiente momento</Boton>
          : <Boton info="Reinicia el recorrido desde el primer paso." onClick={() => { setHora(''); setEnviado(false); setAcepto(false); ir(1) }}>Empezar de nuevo</Boton>}
      </>)}
    </main>
  )
}

export default function Flujo({ reales }: { reales: Compita[] }) { return <Suspense><Pasos reales={reales} /></Suspense> }
