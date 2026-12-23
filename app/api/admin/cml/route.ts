import { err, ok } from '@/lib/api'
import { ErrorPuenteCml, fechaCml, idCml, leerConfiguracionPuenteCml, registro } from '@/lib/cml-hoja'
import { ErrorFuenteCml, fuenteCml, nombreFuenteCml, type NombreFuenteCml } from '@/lib/cml-fuente'
import { MOTIVOS_PERDIDA, cerradoCml, errorSiguientePaso } from '@/lib/cml-tipos'
import { requierePermiso } from '@/lib/permisos'
import { validarEventoCml } from '@/lib/cml-eventos'
import { invitarCliente } from '@/lib/acciones-equipo'
import { revisarCorreo } from '@/lib/validar'
import { olvidarCuentaCml } from '@/lib/cml-pendientes'
import type { FuenteCml } from '@/lib/cml-tipos'

// CML · Familias. La fuente (hoja o Supabase) la elige el interruptor de la base; ver lib/cml-interruptor.ts.
// Regla del CML (las dos fuentes): un lead abierto nunca se queda sin próxima acción con fecha, y cerrar como Perdido exige motivo.

const hoyNY = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/New_York' }).format(new Date())

function registrarErrorCml(e: unknown, nombre: NombreFuenteCml) {
  if (nombre === 'supabase' || e instanceof ErrorFuenteCml) {
    console.error('[CML]', JSON.stringify({ fuente: nombre, nombre: e instanceof Error ? e.name : 'desconocido', mensaje: e instanceof Error ? e.message.slice(0, 200) : '' }))
    return
  }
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
  const nombre = await nombreFuenteCml()
  const fuente = fuenteCml(nombre)
  try {
    if (id !== null) return idCml(id) ? ok(await fuente.ficha(id)) : err('ID de lead inválido.')
    const [opciones, leads] = await Promise.all([fuente.opciones(), fuente.listar()])
    return ok({ estado: 'lista' as const, opciones, leads, hoy: hoyNY(), eventos: opciones.eventos === true && typeof fuente.registrarEvento === 'function' })
  } catch (e) {
    registrarErrorCml(e, nombre)
    return e instanceof ErrorPuenteCml && e.fase === 'config' ? err('Conexión del CML sin configurar.', 503) : err('No se pudo consultar el Centro de Mando.', 502)
  }
}

export async function POST(req: Request) {
  const acceso = await requierePermiso('raiz')
  if (!acceso.ok) return acceso.res
  olvidarCuentaCml()
  if (!req.headers.get('content-type')?.startsWith('application/json')) return err('Formato inválido.', 415)
  const input = registro(await req.json().catch(() => null))
  if (input && (input.operacion === 'evento' || input.operacion === 'contrato')) { const nombre = await nombreFuenteCml(); return eventoV3(input, acceso.actor.correo, fuenteCml(nombre), nombre) }
  if (!input || !idCml(input.id) || !['contacto', 'conversion', 'seguimiento'].includes(String(input.operacion))) return err('Acción de CML inválida.')
  const idLead = input.id
  if (input.operacion === 'conversion' && input.confirmarPago !== true) return err('¿Se recibió y verificó el primer pago? Confírmalo para continuar.')

  const nombre = await nombreFuenteCml()
  const fuente = fuenteCml(nombre)
  const hoy = hoyNY()
  let escribio = false
  try {
    const opciones = await fuente.opciones()
    const permitido = (valores: readonly string[], valor: unknown): valor is string => typeof valor === 'string' && valores.includes(valor)
    if (input.operacion === 'contacto') {
      const { operador, canal, resultado, nota, proximaAccion, fechaProxima } = input
      if (!permitido(opciones.responsables, operador) || !operador.trim()) return err('Selecciona un operador válido.')
      if (!permitido(opciones.canales, canal) || !permitido(opciones.resultados, resultado) || typeof nota !== 'string' || nota.length > 400) return err('Revisa el canal, el resultado y la nota.')
      const accion = typeof proximaAccion === 'string' ? proximaAccion.trim() : ''
      const fecha = typeof fechaProxima === 'string' ? fechaProxima : ''
      if (accion.length > 400 || (fecha !== '' && !fechaCml(fecha))) return err('Revisa la próxima acción y su fecha.')
      const actual = await fuente.ficha(idLead)
      if (!cerradoCml(actual.estado)) {
        const problema = errorSiguientePaso(accion, fecha, hoy)
        if (problema) return err(problema)
      }
      escribio = true
      await fuente.registrarContacto({ id: idLead, operador, canal, resultado, nota: nota.trim(), proximaAccion: accion, fechaProxima: fecha })
    } else if (input.operacion === 'conversion') {
      escribio = true
      await fuente.convertir(idLead, acceso.actor.correo)
    } else {
      const { estado, responsable, calificacion, accion, fecha, revision, motivo } = input
      if (!permitido(opciones.estados, estado) || estado === 'Cliente' || typeof accion !== 'string' || accion.length > 400 || typeof fecha !== 'string' || (fecha !== '' && !fechaCml(fecha))) return err('Revisa el estado, la próxima acción y la fecha.')
      if (responsable !== undefined && !permitido(opciones.responsables, responsable)) return err('Responsable inválido.')
      if (calificacion !== undefined && !permitido(opciones.calificaciones, calificacion)) return err('Calificación inválida.')
      if (estado === 'Perdido' && !permitido(MOTIVOS_PERDIDA, motivo)) return err('Indica el motivo por el que se pierde este lead.')
      const actual = await fuente.ficha(idLead)
      if (revision !== actual.revision) return err('Este lead cambió desde que lo abriste. Recarga para ver los cambios.', 409)
      if (estado !== 'Perdido') {
        // Un lead vencido puede cambiar de responsable sin tocar la fecha; si se fija o cambia la acción, la fecha no puede ser anterior a hoy.
        const cambia = accion.trim() !== actual.accion || fecha !== actual.fecha
        const problema = errorSiguientePaso(accion, fecha, cambia ? hoy : '')
        if (problema) return err(problema)
      }
      escribio = true
      const hechas = await fuente.guardarSeguimiento({
        id: idLead, actor: acceso.actor.correo, revision: actual.revision, estado, accion: accion.trim(), fecha,
        motivo: typeof motivo === 'string' ? motivo : '',
        responsable: typeof responsable === 'string' ? responsable : undefined, calificacion: typeof calificacion === 'string' ? calificacion : undefined,
      }, actual)
      if (!hechas) return ok({ lead: null })
    }
    // La ficha releída actualiza tanto el detalle como la fila sin esperar al listado.
    try { return ok({ lead: await fuente.ficha(idLead) }) }
    catch (e) { registrarErrorCml(e, nombre); return ok({ lead: null }) }
  } catch (e) {
    registrarErrorCml(e, nombre)
    if (e instanceof ErrorFuenteCml && e.tipo === 'parcial') return err(e.message, 502)
    if (e instanceof ErrorFuenteCml && e.tipo === 'rechazo') {
      return err(e.message === 'El lead cambió desde que lo abriste' ? 'Este lead cambió desde que lo abriste. Recarga para ver los cambios.' : `${e.message}.`, 409)
    }
    if (!escribio) return err('No se pudo consultar el Centro de Mando.', 502)
    return e instanceof ErrorPuenteCml && e.fase === 'puente' ? err('El Centro de Mando rechazó la operación. Revisa la ficha.', 409)
      : err('No se pudo confirmar la operación. Actualiza la ficha antes de reintentar.', 503)
  }
}

/** v3: un evento por llamada (contacto con su observación, agenda, zona, asignación, cierre, reapertura). El navegador manda su
 *  idActividad: si la red falla y se reintenta, la fuente reconoce el mismo evento y no lo duplica.
 *  «contrato» = cierre Cliente (pago confirmado) + invitación al portal, para que aparezca en Personas › Clientes. */
async function eventoV3(input: Record<string, unknown>, actorCorreo: string, fuente: FuenteCml, nombre: NombreFuenteCml) {
  if (!idCml(input.id)) return err('ID de lead inválido.')
  const idLead = input.id
  if (typeof fuente.registrarEvento !== 'function') return err('Esta fuente del CML todavía no admite la pantalla nueva. Avísale a Lucho.', 409)
  const evento = validarEventoCml(input.operacion === 'contrato' ? { ...registro(input.evento), tipo: 'cierre', resultado: 'Cliente' } : input.evento)
  if (!evento.ok) return err(evento.error)
  if (typeof input.idActividad !== 'string' || !/^ACT-[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.idActividad)) return err('Falta el identificador de la acción. Recarga e inténtalo de nuevo.')
  let correo = ''
  if (input.operacion === 'contrato' && input.invitar === true) {
    correo = typeof input.email === 'string' ? input.email.trim().toLowerCase() : ''
    const rev = revisarCorreo(correo)
    if (!rev.ok) return err(`Para invitarla al portal hace falta un correo válido: ${rev.error}`)
  }
  try {
    const opciones = await fuente.opciones()
    if (opciones.eventos !== true) return err('El puente del Centro de Mando todavía no está en la versión 3. Avísale a Lucho.', 409)
    if (!opciones.responsables.includes(evento.datos.operador)) return err('Selecciona un operador válido.')
    if (evento.datos.tipo === 'asignacion' && !opciones.responsables.includes(String(evento.datos.responsable))) return err('Responsable inválido.')
    await fuente.registrarEvento(idLead, input.idActividad, evento.datos)
    let invitacion: 'enviada' | 'ya_registrada' | 'fallo' | 'omitida' = 'omitida'
    let avisoInvitacion = ''
    if (correo) {
      const ficha = await fuente.ficha(idLead)
      const r = await invitarCliente(ficha.nombre.slice(0, 100) || 'Familia', correo, actorCorreo)
      invitacion = r.ok ? 'enviada' : r.status === 409 ? 'ya_registrada' : 'fallo'
      if (!r.ok) avisoInvitacion = r.error
    }
    let lead = null
    try { lead = await fuente.ficha(idLead) } catch (e) { registrarErrorCml(e, nombre) }
    return ok({ lead, invitacion, avisoInvitacion })
  } catch (e) {
    registrarErrorCml(e, nombre)
    if (e instanceof ErrorPuenteCml && e.fase === 'puente') return err(`El Centro de Mando no lo aceptó: ${e.message}.`, 409)
    if (e instanceof ErrorFuenteCml && e.tipo === 'rechazo') return err(`${e.message}.`, 409)
    return err('No se pudo confirmar. Vuelve a intentarlo: si ya se guardó, no se duplica.', 503)
  }
}
