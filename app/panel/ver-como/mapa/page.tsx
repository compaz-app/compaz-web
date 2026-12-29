// Mapa del sistema: todas las pantallas por quién las ve, con enlace directo a las que se pueden abrir sin ser esa persona. Solo lectura.
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireAuth } from '@/lib/auth'
import { actorDePagina, puede } from '@/lib/permisos'

interface Pantalla { texto: string; que: string; href?: string; nota?: string }
const GRUPOS: { titulo: string; pantallas: Pantalla[] }[] = [
  { titulo: 'Público (sin cuenta)', pantallas: [
    { texto: 'Inicio', que: 'La página principal con la lista de espera.', href: '/' },
    { texto: 'Para ser compita', que: 'Información y postulación de compitas.', href: '/se-compita' },
    { texto: 'Privacidad y cookies', que: 'Qué datos se guardan y qué cookies se usan.', href: '/privacidad' },
    { texto: 'Compitas', que: 'El listado que ve una familia.', href: '/compitas' },
    { texto: 'Solicitar', que: 'Pedir una entrevista con un compita.', href: '/solicitar' },
    { texto: 'Entrar', que: 'Inicio de sesión.', href: '/login' },
  ] },
  { titulo: 'Cliente (familia)', pantallas: [
    { texto: 'Portal', que: 'El centro del cliente: siguiente paso, visitas, avisos y chat.', href: '/panel/ver-como', nota: 'Toca y elige un cliente de la lista.' },
    { texto: 'Contrato del servicio', que: 'Lo que lee y acepta el cliente después de pagar y completar la ficha.', href: '/panel/ver-como/contrato', nota: 'Vista previa, no guarda nada.' },
  ] },
  { titulo: 'Compita', pantallas: [
    { texto: 'Perfil del compita', que: 'Su perfil, sus horas libres y su Telegram.', href: '/panel/ver-como', nota: 'Toca y elige un compita de la lista.' },
    { texto: 'Acuerdo de vinculación', que: 'Lo que lee y acepta el compita después de que lo aprueban.', href: '/panel/ver-como/acuerdo', nota: 'Vista previa, no guarda nada.' },
    { texto: 'Vista de ejemplo del perfil', que: 'Maqueta con datos ficticios.', href: '/compita/perfil/preview' },
  ] },
  { titulo: 'Equipo', pantallas: [
    { texto: 'Panel', que: 'Bandeja, seguimiento, personas, confianza, visitas, pagos y Más.', href: '/panel' },
    { texto: 'Ver como…', que: 'Buscar a una persona y ver su lado.', href: '/panel/ver-como' },
    { texto: 'Seguridad de tu cuenta', que: 'Registrar el autenticador (segundo factor).', href: '/seguridad/segundo-factor' },
  ] },
]

export default async function MapaPage() {
  await requireAuth()
  const actor = await actorDePagina()
  if (!actor || !puede(actor, 'monitorear')) redirect('/panel')
  return (
    <main className="min-h-screen bg-fondo-lavanda px-4 pb-16 pt-4">
      <div className="mx-auto max-w-[640px] space-y-4">
        <Link href="/panel/ver-como" className="text-sm font-bold text-morado-profundo">← Volver a Ver como…</Link>
        <h1 className="text-xl font-extrabold text-morado-profundo">Mapa del sistema</h1>
        <p className="text-sm text-texto-medio">Todas las pantallas que se pueden abrir, por quién las ve. El pago, el onboarding y las salas de visita no tienen vista previa: son de un solo uso de cada persona.</p>
        {GRUPOS.map((g) => (
          <section key={g.titulo} className="space-y-2">
            <h2 className="text-sm font-extrabold">{g.titulo}</h2>
            <ul className="space-y-2">
              {g.pantallas.map((p) => (
                <li key={p.texto} className="rounded-xl border border-borde bg-blanco p-3">
                  {p.href ? <Link prefetch={false} href={p.href} className="text-base font-extrabold text-morado-profundo">{p.texto} ›</Link> : <span className="text-base font-extrabold">{p.texto}</span>}
                  <span className="mt-1 block text-sm text-texto-medio">{p.que}{p.nota ? ` ${p.nota}` : ''}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  )
}
