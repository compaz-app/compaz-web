// La lista de TODAS las reglas de espera y límites del sistema, con su valor de hoy y por qué existen. La lee la pantalla "Límites del sistema" del panel,
// para que el equipo pueda responder "¿por qué no deja hacer esto otra vez?" sin tocar el código.
import { getAjustes } from '@/lib/ajustes'
import { CATALOGO, type ClaveEspera } from '@/lib/esperas'
import { MAX_AYUDA_HORA } from '@/lib/ayuda-portal-tipos'
import { TOPE_CONSULTAS_PANEL } from '@/lib/guardia-trafico'

export interface FilaLimite { clave: ClaveEspera; quien: 'compita' | 'cliente' | 'equipo'; limita: string; porQue: string; valor: string }

export async function catalogoEsperas(): Promise<FilaLimite[]> {
  const a = await getAjustes()
  const valores: Record<ClaveEspera, string> = {
    recordatorio_reciente: `Un mínimo de ${a.recordatorio_cliente_horas} horas entre recordatorios (editable en Ajustes)`,
    recordatorio_limite: `Máximo ${a.recordatorio_cliente_max} por paso (editable en Ajustes)`,
    pago_insistencia: `Una alerta urgente cada ${a.pago_insistencia_min} minutos (editable en Ajustes)`,
    solicitudes_dia: 'Máximo 5 solicitudes en 24 horas',
    solicitud_mismo_compita: 'Una por compita cada 24 horas',
    codigo_fallos: '5 intentos fallidos en 15 minutos',
    codigo_conexion: '30 intentos en 15 minutos por conexión',
    acceso_conexion: '10 enlaces por hora por conexión',
    acceso_correo: 'Un enlace por minuto y correo',
    reconexion_llamada: 'Una reconexión cada 2 minutos',
    ayuda_cliente: 'Un aviso por hora por cliente',
    ayuda_mensajes: `Máximo ${MAX_AYUDA_HORA} mensajes por hora por cliente`,
    eliminar_cuenta_enlace: 'Un enlace cada 10 minutos por cliente',
    chat_limite: '10 mensajes por hora y 50 por día por conexión',
    postulacion_conexion: '50 postulaciones por hora por conexión',
    postulacion_correo: 'Una por correo',
    documentos_subidas: '10 archivos por hora por invitación',
    insistir_aviso: 'Uno cada 30 minutos y 3 por aviso',
    enlace_llamada_equipo: 'Uno cada 5 minutos por solicitud',
    panel_consultas: `Máximo ${TOPE_CONSULTAS_PANEL.max} por minuto por persona y ruta`,
  }
  return (Object.keys(CATALOGO) as ClaveEspera[]).map((clave) => ({ clave, ...CATALOGO[clave], valor: valores[clave] }))
}
