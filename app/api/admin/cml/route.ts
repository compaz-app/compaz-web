import { err, ok } from '@/lib/api'
import { ErrorPuenteCml, fechaCml, fichaPuente, idCml, leerConfiguracionPuenteCml, llamarPuenteCml, listaPuente, opcionesPuente, registro, type AccionCml } from '@/lib/cml-hoja'
import { requierePermiso } from '@/lib/permisos'

function registrarErrorPuente(e: unknown) {
  const { url, token } = leerConfiguracionPuenteCml()
  const error = e instanceof ErrorPuenteCml ? e : new ErrorPuenteCml('puente', 'Error inesperado al procesar el CML', undefined, e)
  console.error('[CML puente]', JSON.stringify({
    fase: error.fase, nombre: error.name, mensaje: error.message, http: error.http,
    urlDefinida: url !== undefined, tokenDefinido: token !== undefined, longitudToken: token?.length ?? 0,
  }))
}

export async function GET(req: Request) {
  const acceso = await requierePermiso('raiz')
  if (!acceso.ok) return acceso.res
  const id = new URL(req.url).searchParams.get('idLead')
  try {
    if (id !== null) return idCml(id) ? ok(fichaPuente(await llamarPuenteCml('ficha', { idLead: id }), id)) : err('ID de lead inválido.')
    const [opciones, leads] = await Promise.all([llamarPuenteCml('opciones'), llamarPuenteCml('listar')])
    return ok({ estado: 'lista' as const, opciones: opcionesPuente(opciones), leads: listaPuente(leads), hoy: new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }).format(new Date()) })
  } catch (e) {
    registrarErrorPuente(e)
    return e instanceof ErrorPuenteCml && e.fase === 'config' ? err('Conexión del CML sin configurar.', 503) : err('No se pudo consultar el Centro de Mando.', 502)
  }
}

export async function POST(req: Request) {
  const acceso = await requierePermiso('raiz')
  if (!acceso.ok) return acceso.res
  if (!req.headers.get('content-type')?.startsWith('application/json')) return err('Formato inválido.', 415)
  const input = registro(await req.json().catch(() => null))
  if (!input || !idCml(input.id) || !['contacto', 'conversion', 'seguimiento'].includes(String(input.operacion))) return err('Acción de CML inválida.')
  const idLead = input.id
  if (input.operacion === 'conversion' && input.confirmarPago !== true) return err('¿Se recibió y verificó el primer pago? Confírmalo para continuar.')

  const plan: [AccionCml, Record<string, unknown>][] = []
  let completadas = 0
  try {
    const opciones = opcionesPuente(await llamarPuenteCml('opciones'))
    const permitido = (valores: string[], valor: unknown): valor is string => typeof valor === 'string' && valores.includes(valor)
    if (input.operacion === 'contacto') {
      const { operador, canal, resultado, nota, proximaAccion, fechaProxima } = input
      if (!permitido(opciones.responsables, operador) || !operador.trim()) return err('Selecciona un operador válido.')
      if (!permitido(opciones.canales, canal) || !permitido(opciones.resultados, resultado) || typeof nota !== 'string' || nota.length > 400) return err('Revisa el canal, el resultado y la nota.')
      if ((proximaAccion !== undefined && (typeof proximaAccion !== 'string' || proximaAccion.length > 400)) || (fechaProxima !== undefined && fechaProxima !== '' && !fechaCml(fechaProxima))) return err('Revisa la próxima acción y su fecha.')
      plan.push(['registrarContacto', { idLead, operador, canal, resultado, nota: nota.trim(),
        ...(typeof proximaAccion === 'string' ? { proximaAccion: proximaAccion.trim() } : {}), ...(fechaProxima === undefined ? {} : { fechaProxima }) }])
    } else if (input.operacion === 'conversion') {
      plan.push(['actualizarEstado', { idLead, estado: 'Cliente', confirmarPago: true }])
    } else {
      const { estado, responsable, calificacion, accion, fecha, revision } = input
      if (!permitido(opciones.estados, estado) || estado === 'Cliente' || typeof accion !== 'string' || accion.length > 400 || (fecha !== '' && !fechaCml(fecha)) || Boolean(accion.trim()) !== Boolean(fecha)) return err('Revisa el estado, la próxima acción y la fecha.')
      if (responsable !== undefined && !permitido(opciones.responsables, responsable)) return err('Responsable inválido.')
      if (calificacion !== undefined && !permitido(opciones.calificaciones, calificacion)) return err('Calificación inválida.')
      const ficha = fichaPuente(await llamarPuenteCml('ficha', { idLead }), idLead)
      if (revision !== ficha.revision) return err('Este lead cambió desde que lo abriste. Recarga para ver los cambios.', 409)
      if (estado !== ficha.estado || accion.trim() !== ficha.accion || fecha !== ficha.fecha) plan.push(['actualizarEstado', { idLead, estado, proximaAccion: accion.trim(), fechaProxima: fecha }])
      if (responsable !== undefined && responsable !== ficha.responsable) plan.push(['asignar', { idLead, responsable }])
      if (calificacion !== undefined && calificacion !== ficha.calificacion) plan.push(['calificar', { idLead, calificacion }])
    }
    for (const [accion, datos] of plan) { await llamarPuenteCml(accion, datos); completadas++ }
    if (!completadas) return ok({ lead: null })
    // La ficha releída actualiza tanto el detalle como la fila sin esperar al listado.
    try { return ok({ lead: fichaPuente(await llamarPuenteCml('ficha', { idLead }), idLead) }) }
    catch (e) { registrarErrorPuente(e); return ok({ lead: null }) }
  } catch (e) {
    registrarErrorPuente(e)
    if (completadas) return err('Se guardaron algunos cambios. Actualiza la ficha antes de reintentar.', 502)
    return e instanceof ErrorPuenteCml && e.fase === 'puente' ? err('El Centro de Mando rechazó la operación. Revisa la ficha.', 409)
      : err('No se pudo confirmar la operación. Actualiza la ficha antes de reintentar.', 503)
  }
}
