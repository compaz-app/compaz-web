// Portal nuevo del cliente (por etapas reemplaza a /dashboard). Una sola tarjeta que dice dónde está y qué sigue, con la barra de 6 pasos.
// Hoy solo lo ve el equipo en vista previa de un cliente (?preview=<id>) mientras el ajuste `portal_nuevo` esté en 0.
import { redirect } from 'next/navigation'
import { requireAuth, usuarioVerificado, getClienteActivo, isAdminEmail } from '@/lib/auth'
import { clienteVePortalNuevo } from '@/lib/portal-activacion'
import { accesoPortal, cargarPortal, refrescoRapido } from '@/lib/portal'
import Pasos from '@/components/ui/base/Pasos'
import Aviso from '@/components/ui/base/Aviso'
import TarjetaEstado from '@/components/portal/TarjetaEstado'
import BotonCerrarSesion from '@/components/ui/BotonCerrarSesion'
import NavPortal from '@/components/portal/NavPortal'
import SeccionVisitas from '@/components/portal/SeccionVisitas'
import { tarjetaParaPestana } from '@/lib/portal-estados'
import SeccionCuenta from '@/components/portal/SeccionCuenta'
import AutoRefresh from '@/components/ui/AutoRefresh'
import UnaSolaPestana from '@/components/ui/UnaSolaPestana'
import NovedadesEnVivo from '@/components/ui/NovedadesEnVivo'
import { TarjetasProximamente } from '@/components/ui/Proximamente'
import VisitaWatcher from '@/components/ui/VisitaWatcher'
import { cargarDatosPortal } from '@/lib/portal-datos'
import { registrarAcceso } from '@/lib/alertas-admin'
import { ventanaVigente, marcarVentana } from '@/lib/cron'
import { pestanaDeSec, esParteCuenta } from '@/lib/portal-secciones'
import { contarNovedadesSinAbrir, marcarNovedadesAbiertas, listarAvisosPortal, type AvisoPortal } from '@/lib/novedades'
import AjusteMovil from '@/components/portal/AjusteMovil'
import Link from 'next/link'
import AyudaPortal from '@/components/portal/AyudaPortal'
import { mensajesDeAyuda } from '@/lib/ayuda-portal'
import { esTemaAyuda, rutaAyuda } from '@/lib/ayuda-portal-tipos'
import CampanaAvisos from '@/components/portal/CampanaAvisos'
import { marcarReporteVisto } from '@/lib/reporte-visto'
import PlanesPago from '@/components/ui/PlanesPago'
import { compitaEnCamino } from '@/lib/compita-en-camino'
import { rechazosRecientes } from '@/lib/rechazos-recientes'
import { contarMensajesSinLeer, marcarChatLeido } from '@/lib/portal-mensajes'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Mi portal', robots: { index: false, follow: false } }

export default async function PortalPage({ searchParams }: { searchParams: Promise<{ preview?: string; sec?: string; ayuda?: string; tema?: string }> }) {
  const { preview, sec, ayuda, tema } = await searchParams
  const enAyuda = ayuda === '1'
  // El correo de respuesta trae aquí: sin sesión, el login recuerda el destino.
  if (enAyuda && !(await usuarioVerificado()).data.user) redirect(`/login?returnTo=${encodeURIComponent(rutaAyuda())}`)
  const session = await requireAuth()
  const pestana = enAyuda ? null : pestanaDeSec(sec)
  const esAdmin = isAdminEmail(session.user.email ?? '')
  // Cliente bloqueado o eliminado: fuera, aunque su sesión siga vigente.
  if (!esAdmin && !(await getClienteActivo())) redirect('/login?error=bloqueado')
  const activo = esAdmin ? false : await clienteVePortalNuevo(session.user.id)
  const acceso = accesoPortal({ esAdmin, previewUid: preview ?? null, portalNuevoActivo: activo })
  if (acceso === 'admin') redirect('/panel')
  if (acceso === 'viejo') redirect('/dashboard')

  const uid = esAdmin && preview ? preview : session.user.id
  // Abrir Visitas con el reporte ya listo lo da por visto, ANTES de armar la tarjeta: así «¿cómo te fue?» pasa de una vez a agendar la siguiente.
  if (!esAdmin && pestana === 'visitas') await marcarReporteVisto(uid)
  const portal = await cargarPortal(uid)
  // Ver el portal de otro cliente es un acceso a sus datos: queda anotado ANTES de mostrarlo y, si no se puede anotar, no se muestra.
  if (esAdmin && preview) {
    const clavePrev = `preview_acceso:${session.user.id}:${preview}`
    // Anotar cada cambio de pestaña llenaría el registro: se anota una vez cada 30 minutos por persona y cliente, y la ventana solo se marca si la anotación salió bien.
    const anotado = (await ventanaVigente(clavePrev, 30 * 60_000)) || await registrarAcceso(`${session.user.email} abrió la vista previa del portal de ${portal.nombre || 'un cliente'}`, { categoria: 'acceso_contacto', entidad: { tipo: 'cliente', id: preview, nombre: portal.nombre || 'Cliente' } })
    if (!anotado) redirect('/panel')
    await marcarVentana(clavePrev)
  }
  // Círculos rojos: la campana cuenta los avisos nuevos y Visitas los mensajes sin leer. Entrar a Visitas deja todo atendido (el chat queda a la vista).
  // El equipo en vista previa no marca ni cuenta nada (no es el cliente).
  let avisos: AvisoPortal[] = []; let avisosNuevos = 0; let mensajesNuevos = 0
  if (!esAdmin) {
    if (pestana === 'visitas') await Promise.all([marcarNovedadesAbiertas(uid), marcarChatLeido(uid)])
    else [avisosNuevos, mensajesNuevos] = await Promise.all([contarNovedadesSinAbrir(uid), contarMensajesSinLeer(uid)])
    avisos = await listarAvisosPortal(uid)
  }
  // Sin visitas disponibles: los planes salen ahí mismo, para comprar sin pedirle nada al equipo.
  const sinVisitas = portal.estado.codigo === 'plan_agotado' || portal.estado.codigo === 'sin_plan'
  const datos = (!pestana || pestana === 'inicio') && !sinVisitas ? null : await cargarDatosPortal(uid)
  const planes = sinVisitas && datos && !esAdmin && !enAyuda && pestana !== 'cuenta' ? <PlanesPago pendiente={datos.pendientePago as never} compita={portal.compita?.split(' ')[0]} /> : null
  const enCamino = await compitaEnCamino(uid)
  const rechazos = pestana === 'inicio' ? await rechazosRecientes(uid) : []
  const mensajes = enAyuda ? await mensajesDeAyuda(uid) : []
  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4 lg:max-w-2xl lg:pb-12">
      {esAdmin && <Aviso tono="advertencia">Vista previa del portal nuevo de {portal.nombre || 'este cliente'}. Los botones de acción no se ejecutan en la vista previa.</Aviso>}
      <header className="flex items-center justify-between">
        <span className="text-lg font-extrabold text-morado-medio">Compaz</span>
        <span className="flex items-center gap-1 text-base text-morado-claro"><span className="hidden sm:inline">Hola, {portal.nombre.split(' ')[0] || 'bienvenido'}</span><Link href={rutaAyuda({ preview: esAdmin ? preview : null })} aria-current={enAyuda ? 'page' : undefined} className={`ml-1 inline-flex min-h-11 items-center rounded-full border px-3 text-base font-bold ${enAyuda ? 'border-morado-medio bg-morado-medio text-blanco' : 'border-borde bg-blanco text-morado-medio hover:bg-fondo-claro'}`}>Ayuda</Link>{!esAdmin && <CampanaAvisos avisos={avisos} nuevos={avisosNuevos} />}{!esAdmin && <BotonCerrarSesion />}</span>
      </header>
      <NavPortal actual={pestana} preview={esAdmin ? preview : null} insignias={{ visitas: mensajesNuevos }} />
      {enCamino && (
        <div role="status" className="rounded-2xl bg-naranja px-4 py-4 text-blanco">
          <p className="text-2xl font-extrabold leading-tight">{enCamino.nombre} va en camino</p>
          <p className="mt-1 text-base font-bold">Avisa a quien debe abrir la puerta.</p>
        </div>
      )}
      {enAyuda && <AyudaPortal mensajes={mensajes} tema={esTemaAyuda(tema) ? tema : null} preview={esAdmin ? preview : null} />}
      {pestana && pestana !== 'inicio' && <TarjetaEstado tarjeta={tarjetaParaPestana(portal.tarjeta, pestana)} compita={null} visitaId={portal.estado.visitaId} solicitudId={portal.estado.solicitudId} estado={portal.estado.codigo} vistaPrevia={esAdmin} />}
      {pestana !== 'inicio' && planes}
      {pestana === 'inicio' && (
        <>
          <Pasos pasos={portal.pasos} actual={portal.estado.paso} />
          {rechazos.map((n) => <Aviso key={n} tono="advertencia">{n} no puede atender tu solicitud. No pagaste nada por ella: puedes elegir a otro compita.</Aviso>)}
          <TarjetaEstado tarjeta={tarjetaParaPestana(portal.tarjeta, 'inicio')} compita={portal.compita} visitaId={portal.estado.visitaId} solicitudId={portal.estado.solicitudId} estado={portal.estado.codigo} vistaPrevia={esAdmin} />
          {planes}
          <details className="group rounded-2xl border border-borde bg-blanco px-4 py-1">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-base font-extrabold text-morado-claro [&::-webkit-details-marker]:hidden">Pronto en Compaz<span aria-hidden className="text-morado-sutil group-open:rotate-90">▸</span></summary>
            <div className="pb-3"><TarjetasProximamente grande={false} ids={['voluntariado', 'mascotas']} /></div>
          </details>
        </>
      )}
      {datos && pestana === 'visitas' && <SeccionVisitas d={datos} vistaPrevia={esAdmin} />}
      {datos && pestana === 'cuenta' && <SeccionCuenta d={datos} vistaPrevia={esAdmin} pedida={esParteCuenta(sec) ? sec : null} />}
      {!esAdmin && <VisitaWatcher usuarioId={uid} visitaActivaId={portal.estado.visitaId ?? null} compitaNombre={portal.compita ?? undefined} />}
      {!esAdmin && <UnaSolaPestana />}
      <AjusteMovil />
      {!esAdmin && <NovedadesEnVivo usuarioId={uid} />}
      {!esAdmin && <AutoRefresh intervaloSeg={15} rapido={refrescoRapido(portal.estado)} reposoSeg={90} />}
    </main>
  )
}
