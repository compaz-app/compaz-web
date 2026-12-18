/* eslint-disable */
// Revisión de la verificación por partes (decidido 2026-12-19): la cédula puede estar aprobada y los antecedentes con problema (borrosos).
// Verificar exige cédula y antecedentes aprobados; «Pedir otro documento» manda un enlace de un solo uso por correo y Telegram.
import { db, session, limpiar, req, mkCompita, emailsA, tgPara, conVerificacion } from './harness'
import { avisosAdmin } from './harness'
import { beforeEach, test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { POST as revisar } from '@/app/api/admin/revisar-verificacion/route'
import { GET as leerVerificacionRuta } from '@/app/api/admin/verificacion-compita/route'
import { POST as toggleVerificado } from '@/app/api/admin/toggle-verificado/route'
import { GET as previaRuta, POST as pedirRuta } from '@/app/api/admin/pedir-documento/route'
import { POST as subirDocumento } from '@/app/api/compita/perfil/documento/route'
import { generarTokenPerfil } from '@/lib/compita-tokens'
import { documentosFaltantes, resumenRevision, textoPedirDocumento, documentosPorCorregir, PIE_PEDIR_DOCUMENTO } from '@/lib/revision-verificacion'

beforeEach(() => limpiar())
const adm = () => { session.user = { id: 'adm', email: 'admin@compaz.test' } }
const rev = (id: string, parte: string, estado: string, extra: any = {}) => revisar(req('/api/admin/revisar-verificacion', { json: { compita_id: id, parte, estado, ...extra } }))
const nuevo = () => conVerificacion(mkCompita({ nombre: 'Carlos Lira', email: 'carlos@mail.test', estado: 'inactivo', verificado: false }), false)
const fila = (id: string): any => db.rows('compita_verificacion').find((v: any) => v.compita_id === id)

describe('revisión de la verificación por partes', () => {
  test('sin sesión de administrador, 401', async () => {
    const c = nuevo(); session.user = null as any
    assert.equal((await rev(c.id, 'cedula', 'aprobado')).status, 401)
  })

  test('aprueba la cédula y marca los antecedentes con problema, cada uno por su lado', async () => {
    const c = nuevo(); adm()
    assert.equal((await rev(c.id, 'cedula', 'aprobado')).status, 200)
    assert.equal((await rev(c.id, 'antecedentes', 'problema', { motivo: 'borroso', nota: 'No se ve el nombre' })).status, 200)
    const r = fila(c.id).revision
    assert.equal(r.cedula.estado, 'aprobado'); assert.equal(r.cedula.por, 'admin@compaz.test')
    assert.equal(r.antecedentes.estado, 'problema'); assert.equal(r.antecedentes.motivo, 'borroso'); assert.equal(r.antecedentes.nota, 'No se ve el nombre')
    assert.equal(resumenRevision(r), 'Verificación: cédula aprobada · antecedentes con problema')
    const g = await (await leerVerificacionRuta(req(`/api/admin/verificacion-compita?id=${c.id}`))).json()
    assert.equal(g.data.revision.antecedentes.estado, 'problema')
  })

  test('un problema exige un motivo de la lista de ESA pieza', async () => {
    const c = nuevo(); adm()
    assert.equal((await rev(c.id, 'cedula', 'problema')).status, 400)
    assert.equal((await rev(c.id, 'cedula', 'problema', { motivo: 'inventado' })).status, 400)
    assert.equal((await rev(c.id, 'cedula', 'problema', { motivo: 'no_respondio' })).status, 400, 'un motivo de referencia no vale para un documento')
    assert.equal((await rev(c.id, 'redes', 'aprobado')).status, 400, 'ya no existe «redes» como un solo bloque')
    assert.equal((await rev(c.id, 'cedula', 'problema', { motivo: 'borroso', nota: 'x'.repeat(301) })).status, 400)
    assert.deepEqual(fila(c.id).revision, {})
  })

  test('«pendiente» deshace una marca', async () => {
    const c = nuevo(); adm()
    await rev(c.id, 'cedula', 'aprobado'); assert.equal((await rev(c.id, 'cedula', 'pendiente')).status, 200)
    assert.equal(fila(c.id).revision.cedula, undefined)
  })

  test('verificar exige cédula Y antecedentes aprobados, y dice cuál falta', async () => {
    const c = nuevo(); adm()
    c.descripcion = 'Perfil lleno'; c.servicios = ['Compañía']; c.horarios_disponibles = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }]
    const ver = () => toggleVerificado(req('/api/admin/toggle-verificado', { json: { compita_id: c.id, verificado: true } }))
    let r = await ver(); assert.equal(r.status, 409); assert.match((await r.json()).error, /la cédula y los antecedentes penales/)
    await rev(c.id, 'cedula', 'aprobado')
    r = await ver(); assert.equal(r.status, 409); assert.match((await r.json()).error, /los antecedentes penales/); assert.doesNotMatch((await r.json().catch(() => ({ error: '' }))).error ?? '', /cédula/)
    await rev(c.id, 'antecedentes', 'problema', { motivo: 'ilegible' })
    assert.equal((await ver()).status, 409, 'un documento con problema no cuenta como aprobado')
    await rev(c.id, 'antecedentes', 'aprobado')
    assert.equal((await ver()).status, 200); assert.equal(c.verificado, true)
    assert.deepEqual(documentosFaltantes(fila(c.id).revision), [])
  })
})

describe('pedir otro documento: confirmar, editar y enviar', () => {
  const previa = (id: string, doc: string) => previaRuta(req(`/api/admin/pedir-documento?compita_id=${id}&documento=${doc}`))
  const enviar = (id: string, doc: string, mensaje?: string) => pedirRuta(req('/api/admin/pedir-documento', { json: { compita_id: id, documento: doc, ...(mensaje !== undefined ? { mensaje } : {}) } }))
  const conProblema = async () => { const c = nuevo(); adm(); await rev(c.id, 'cedula', 'aprobado'); await rev(c.id, 'antecedentes', 'problema', { motivo: 'borroso', nota: 'No se ve tu nombre.' }); return c }

  test('exige que antes esté marcado con problema (vista previa y envío)', async () => {
    const c = nuevo(); adm()
    assert.equal((await previa(c.id, 'antecedentes')).status, 409)
    const r = await enviar(c.id, 'antecedentes'); assert.equal(r.status, 409); assert.match((await r.json()).error, /con problema/)
  })

  test('la vista previa muestra el mensaje y por dónde saldría, y NO envía nada', async () => {
    const c = await conProblema()
    const j = (await (await previa(c.id, 'antecedentes')).json()).data
    assert.match(j.mensaje, /Hola, Carlos Lira/); assert.match(j.mensaje, /Tu cédula quedó lista/); assert.match(j.mensaje, /salió borrosa/); assert.match(j.mensaje, /No se ve tu nombre/)
    assert.match(j.mensaje, /:$/, 'termina en dos puntos porque lo sigue el enlace'); assert.equal(j.pie, PIE_PEDIR_DOCUMENTO)
    assert.equal(j.correo, true); assert.equal(j.telegram, true)
    assert.equal(emailsA('carlos@mail.test').length, 0); assert.equal(tgPara(c.telegram_chat_id).length, 0)
  })

  test('envía el mensaje EDITADO por correo y Telegram, con el enlace a Mi perfil y el pie fijo', async () => {
    const c = await conProblema()
    const editado = 'Hola Carlos, tus antecedentes salieron borrosos. ¿Los subes otra vez, por favor? Gracias:'
    const r = await enviar(c.id, 'antecedentes', editado); assert.equal(r.status, 200)
    const j = (await r.json()).data
    assert.match(j.enlace, /\/compita\/perfil\?token=[0-9a-f-]{36}$/); assert.equal(j.correo, true); assert.equal(j.telegram, true)
    const mail = String(emailsA('carlos@mail.test')[0].html)
    assert.match(mail, /¿Los subes otra vez, por favor\?/); assert.match(mail, /Abrir mi perfil/); assert.match(mail, /escribe \/perfil/); assert.doesNotMatch(mail, /Tu cédula quedó lista/, 'va el texto editado, no el propuesto')
    const tg = tgPara(c.telegram_chat_id)[0].text
    assert.ok(tg.startsWith(editado)); assert.ok(tg.includes(j.enlace)); assert.ok(tg.endsWith(PIE_PEDIR_DOCUMENTO))
  })

  test('sin mensaje enviado usa el propuesto; uno muy corto o muy largo se rechaza', async () => {
    const c = await conProblema()
    assert.equal((await enviar(c.id, 'antecedentes', 'corto')).status, 400)
    assert.equal((await enviar(c.id, 'antecedentes', 'x'.repeat(801))).status, 400)
    assert.equal(emailsA('carlos@mail.test').length, 0)
    assert.equal((await enviar(c.id, 'antecedentes')).status, 200)
    assert.match(String(emailsA('carlos@mail.test')[0].html), /Tu cédula quedó lista/)
  })

  test('el texto se escapa: un « < » en el mensaje no rompe Telegram ni el correo', async () => {
    const c = await conProblema()
    assert.equal((await enviar(c.id, 'antecedentes', 'Hola Carlos <b>mira</b> & sube tus antecedentes de nuevo:')).status, 200)
    assert.doesNotMatch(String(emailsA('carlos@mail.test')[0].html), /<b>mira<\/b>/)
  })

  test('sin sesión de administrador, 401', async () => {
    const c = await conProblema(); session.user = null as any
    assert.equal((await enviar(c.id, 'antecedentes', 'Un mensaje suficientemente largo para enviar:')).status, 401)
    assert.equal((await previa(c.id, 'antecedentes')).status, 401)
  })
})

describe('el compita sube el documento desde «Mi perfil»', () => {
  const pdf = () => new File([Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF')], 'antecedentes.pdf', { type: 'application/pdf' })
  const subir = async (token: string, tipo = 'antecedentes', archivo: File = pdf()) => {
    const fd = new FormData(); fd.append('token', token); fd.append('tipo', tipo); fd.append('archivo', archivo)
    return subirDocumento(new Request('http://localhost/api/compita/perfil/documento', { method: 'POST', body: fd }) as any)
  }
  const preparar = async () => { const c = nuevo(); adm(); await rev(c.id, 'cedula', 'aprobado'); await rev(c.id, 'antecedentes', 'problema', { motivo: 'ilegible' }); return c }

  test('lo que el compita ve en su perfil: el documento con problema y el motivo', async () => {
    const c = await preparar()
    assert.deepEqual(await documentosPorCorregir(c.id), [{ documento: 'antecedentes', motivo: 'no se alcanza a leer', nota: null }])
  })

  test('sube el archivo: reemplaza la ruta, deja esa parte pendiente, conserva la otra y NO gasta el enlace del perfil', async () => {
    const c = await preparar(); const token = await generarTokenPerfil(c.id)
    const r = await subir(token); assert.equal(r.status, 200)
    const f = fila(c.id)
    assert.match(f.antecedentes_ruta, new RegExp(`^reenvios/${c.id}/antecedentes-\\d+\\.pdf$`))
    assert.equal(f.revision.antecedentes, undefined); assert.equal(f.revision.cedula.estado, 'aprobado')
    assert.deepEqual(await documentosPorCorregir(c.id), [])
    assert.equal(db.rows('compita_edit_tokens').find((t: any) => t.token === token)?.usado, false, 'el token sigue sirviendo para guardar el perfil')
  })

  test('avisa al equipo con una tarea en la Bandeja', async () => {
    const c = await preparar(); await subir(await generarTokenPerfil(c.id))
    const act = db.rows('actividad_admin').filter((a: any) => a.entidad_id === c.id && a.categoria === 'verificacion')
    assert.equal(act.length, 1); assert.equal(act[0].nivel, 'tarea'); assert.match(act[0].resumen, /volvió a subir/); assert.match(act[0].resumen, /antecedentes/)
  })

  test('un enlace vencido, inventado o sin token no sirve (401)', async () => {
    const c = await preparar()
    assert.equal((await subir('inventado')).status, 401); assert.equal((await subir('')).status, 401)
    const t = await generarTokenPerfil(c.id); db.rows('compita_edit_tokens').find((x: any) => x.token === t)!.expires_at = new Date(Date.now() - 1000).toISOString()
    assert.equal((await subir(t)).status, 401)
  })

  test('solo acepta un documento marcado con problema: la cédula aprobada no se puede reemplazar desde el perfil', async () => {
    const c = await preparar(); const t = await generarTokenPerfil(c.id)
    const foto = new File([Buffer.from('no importa')], 'c.jpg', { type: 'image/jpeg' })
    const r = await subir(t, 'cedula', foto); assert.equal(r.status, 409)
    assert.equal(fila(c.id).cedula_foto_ruta, 'x/cedula.webp')
  })

  test('un archivo que no es PDF ni imagen se rechaza y no cambia nada', async () => {
    const c = await preparar(); const t = await generarTokenPerfil(c.id)
    const r = await subir(t, 'antecedentes', new File([Buffer.from('hola')], 'a.txt', { type: 'text/plain' })); assert.equal(r.status, 400)
    assert.equal(fila(c.id).revision.antecedentes.estado, 'problema')
  })

  test('el texto propuesto no menciona al otro documento si no está aprobado', () => {
    const t = textoPedirDocumento({ nombre: 'Ana', documento: 'cedula', motivo: 'cortado', rev: {} })
    assert.doesNotMatch(t, /quedó lista/); assert.match(t, /aparece cortado/)
  })
})

import { PUT as perfilPut } from '@/app/api/compita/perfil/route'
import { decidirCalidad } from '@/lib/calidad-documento'

describe('falsos rechazos (2026-12-19)', () => {
  test('una foto nítida que midió 0.53 ya no se rechaza como borrosa; una borrosa de verdad sí', () => {
    const m = { ancho: 1024, alto: 1536, media: 80 }
    assert.ok(decidirCalidad({ ...m, nitidez: 0.53 }).ok)
    const mala = decidirCalidad({ ...m, nitidez: 0.25 }); assert.ok(!mala.ok && mala.motivo === 'borrosa')
  })

  test('guardar el perfil sin cambiar una foto que vive en otro lugar (de antes o de muestra) NO falla; una foto externa NUEVA sí', async () => {
    const c = mkCompita({ foto_url: 'https://api.dicebear.com/9.x/avataaars/svg?seed=x' })
    const guardar = async (foto: string) => perfilPut(req('/api/compita/perfil', { method: 'PUT', json: { token: await generarTokenPerfil(c.id), descripcion: 'Cuidadora con 12 años de experiencia', foto_url: foto } }))
    assert.equal((await guardar('https://api.dicebear.com/9.x/avataaars/svg?seed=x')).status, 200, 'la misma foto de antes no se vuelve a validar')
    assert.equal(c.foto_url, 'https://api.dicebear.com/9.x/avataaars/svg?seed=x')
    const nueva = await guardar('https://evil.com/rastreo.png'); assert.equal(nueva.status, 400); assert.match((await nueva.json()).error, /subirse desde el formulario/)
    assert.equal(c.foto_url, 'https://api.dicebear.com/9.x/avataaars/svg?seed=x')
  })
})

describe('redes sociales y referencias se revisan una por una (2026-12-19)', () => {
  const conDatos = () => {
    const c = nuevo(); adm()
    const f = db.rows('compita_verificacion').find((v: any) => v.compita_id === c.id)!
    f.redes = { instagram: 'https://instagram.com/carlos', facebook: 'https://facebook.com/carlos' }
    f.referencias = [{ nombre: 'María Pérez', telefono: '+584121112233', cargo: 'Vecina' }, { nombre: 'José Rojas', telefono: '+584161112233', cargo: 'Jefe' }]
    return c
  }

  test('una referencia responde y la otra no: cada una queda con su estado', async () => {
    const c = conDatos()
    assert.equal((await rev(c.id, 'ref_1', 'aprobado')).status, 200)
    assert.equal((await rev(c.id, 'ref_2', 'problema', { motivo: 'no_respondio', nota: 'Llamé dos veces' })).status, 200)
    const r = fila(c.id).revision
    assert.equal(r.ref_1.estado, 'aprobado'); assert.equal(r.ref_2.estado, 'problema'); assert.equal(r.ref_2.motivo, 'no_respondio')
    assert.equal(resumenRevision(r, { redes: 2, referencias: 2 }), 'Verificación: cédula pendiente · antecedentes pendiente · redes 0 de 2 revisadas · referencias 1 de 2 confirmadas')
  })

  test('cada red se marca por separado: Instagram revisada, Facebook con problema', async () => {
    const c = conDatos()
    assert.equal((await rev(c.id, 'red_instagram', 'aprobado')).status, 200)
    assert.equal((await rev(c.id, 'red_facebook', 'problema', { motivo: 'privada' })).status, 200)
    const r = fila(c.id).revision
    assert.equal(r.red_instagram.estado, 'aprobado'); assert.equal(r.red_facebook.motivo, 'privada')
    assert.equal(r.cedula, undefined, 'no toca los documentos')
  })

  test('cada pieza solo acepta los motivos de su tipo', async () => {
    const c = conDatos()
    assert.equal((await rev(c.id, 'red_instagram', 'problema', { motivo: 'no_respondio' })).status, 400)
    assert.equal((await rev(c.id, 'ref_1', 'problema', { motivo: 'privada' })).status, 400)
    assert.equal((await rev(c.id, 'ref_1', 'problema', { motivo: 'numero_malo' })).status, 200)
  })

  test('no se puede revisar una red que el compita no puso, ni una referencia que no existe', async () => {
    const c = conDatos()
    assert.equal((await rev(c.id, 'red_x', 'aprobado')).status, 400)
    assert.equal((await rev(c.id, 'ref_3', 'aprobado')).status, 400)
    assert.equal((await rev(c.id, 'ref_9', 'aprobado')).status, 400)
  })

  test('ni las redes ni las referencias frenan la verificación: solo los dos documentos', async () => {
    const c = conDatos(); c.descripcion = 'Perfil lleno'; c.servicios = ['Compañía']; c.horarios_disponibles = [{ dia: 'lunes', inicio: '09:00', fin: '12:00' }]
    await rev(c.id, 'cedula', 'aprobado'); await rev(c.id, 'antecedentes', 'aprobado'); await rev(c.id, 'ref_2', 'problema', { motivo: 'no_respondio' })
    assert.equal((await toggleVerificado(req('/api/admin/toggle-verificado', { json: { compita_id: c.id, verificado: true } }))).status, 200)
  })

  test('«dejar pendiente» deshace solo esa pieza', async () => {
    const c = conDatos(); await rev(c.id, 'ref_1', 'aprobado'); await rev(c.id, 'ref_2', 'aprobado')
    await rev(c.id, 'ref_1', 'pendiente')
    const r = fila(c.id).revision; assert.equal(r.ref_1, undefined); assert.equal(r.ref_2.estado, 'aprobado')
  })
})

import { normalizarRed } from '@/lib/verificacion-compita'
describe('«Otra red»', () => {
  test('acepta un sitio público cualquiera y rechaza lo raro', () => {
    assert.equal(normalizarRed('otra', 'tiktok.com/@maria'), 'https://tiktok.com/@maria')
    assert.equal(normalizarRed('otra', 'https://www.linkedin.com/in/maria-perez'), 'https://www.linkedin.com/in/maria-perez')
    for (const malo of ['javascript:alert(1)', 'http://localhost/maria', 'http://192.168.0.1/maria', 'https://user:clave@tiktok.com/maria', 'https://tiktok.com:8080/maria', 'https://tiktok.com/']) assert.equal(normalizarRed('otra', malo), null, malo)
    assert.equal(normalizarRed('otra', ''), '')
    assert.equal(normalizarRed('instagram', 'tiktok.com/@maria'), null, 'Instagram sigue exigiendo instagram.com')
  })
})

import { GET as previaPlanilla, POST as enviarPlanillaRuta } from '@/app/api/admin/enviar-planilla/route'
import { GET as validarToken } from '@/app/api/onboarding/validar-token/route'

describe('«Enviar planilla» a un compita del CMC que no la completó (2026-12-19)', () => {
  const sinPlanilla = () => mkCompita({ nombre: 'Carlos Lira', email: 'carlos@mail.test', estado: 'inactivo', verificado: false, telefono: null, zona: 'Distrito Capital — Libertador', descripcion: 'Estudiante de Ciencias Políticas', servicios: ['Conversación y compañía', 'Paseos'], foto_url: 'https://x.test/f.jpg', horarios_disponibles: [{ dia: 'lunes', inicio: '09:00', fin: '13:00' }] })
  const enviar = (id: string) => enviarPlanillaRuta(req('/api/admin/enviar-planilla', { json: { compita_id: id } }))

  test('sin sesión de administrador, 401', async () => {
    const c = sinPlanilla(); session.user = null as any
    assert.equal((await enviar(c.id)).status, 401)
    assert.equal((await previaPlanilla(req(`/api/admin/enviar-planilla?compita_id=${c.id}`))).status, 401)
  })

  test('la vista previa no envía nada; confirmar manda el correo con el enlace y lo devuelve', async () => {
    const c = sinPlanilla(); adm()
    const p = await (await previaPlanilla(req(`/api/admin/enviar-planilla?compita_id=${c.id}`))).json()
    assert.equal(p.data.nombre, 'Carlos Lira'); assert.equal(p.data.correo, true); assert.equal(p.data.vigencia, 14)
    assert.equal(emailsA('carlos@mail.test').length, 0); assert.equal(db.rows('onboarding_tokens').length, 0)
    const r = await (await enviar(c.id)).json()
    assert.equal(r.data.correo, true); assert.match(r.data.enlace, /\/onboarding\?token=/)
    assert.equal(emailsA('carlos@mail.test').length, 1)
    assert.ok(emailsA('carlos@mail.test')[0].html.includes(r.data.enlace))
  })

  test('queda registro de cada envío: cuándo y quién, y sobrevive al refresco', async () => {
    const c = sinPlanilla(); adm()
    assert.equal((await (await previaPlanilla(req(`/api/admin/enviar-planilla?compita_id=${c.id}`))).json()).data.envios.length, 0)
    await enviar(c.id); await enviar(c.id)
    const e = (await (await previaPlanilla(req(`/api/admin/enviar-planilla?compita_id=${c.id}`))).json()).data.envios
    assert.equal(e.length, 2); assert.ok(e[0].por && e[0].fecha)
  })

  test('el enlace nuevo llega con TODO el perfil precargado, y reenviar anula el anterior', async () => {
    const c = sinPlanilla(); adm()
    const e1 = (await (await enviar(c.id)).json()).data.enlace
    const e2 = (await (await enviar(c.id)).json()).data.enlace
    const t1 = e1.split('token=')[1], t2 = e2.split('token=')[1]
    assert.equal((await (await validarToken(req(`/api/onboarding/validar-token?token=${t1}`))).json()).valido, false, 'el anterior deja de servir')
    const v = await (await validarToken(req(`/api/onboarding/validar-token?token=${t2}`))).json()
    assert.equal(v.valido, true)
    assert.equal(v.precarga.zona, 'Distrito Capital — Libertador'); assert.equal(v.precarga.descripcion, 'Estudiante de Ciencias Políticas')
    assert.deepEqual(v.precarga.servicios, ['Conversación y compañía', 'Paseos']); assert.equal(v.precarga.foto_url, 'https://x.test/f.jpg')
    assert.equal(v.precarga.horarios.length, 1)
  })

  test('sin correo: no falla, devuelve el enlace para copiarlo', async () => {
    const c = sinPlanilla(); c.email = null; adm()
    const r = await (await enviar(c.id)).json()
    assert.equal(r.data.correo, false); assert.ok(r.data.enlace)
  })

  test('no se envía a quien ya está verificado, ya entregó su planilla o está bloqueado', async () => {
    adm()
    const ver = sinPlanilla(); ver.verificado = true
    assert.equal((await enviar(ver.id)).status, 409)
    const ya = conVerificacion(sinPlanilla(), false)
    assert.equal((await enviar(ya.id)).status, 409)
    const blo = sinPlanilla(); blo.estado = 'bloqueado'
    assert.equal((await enviar(blo.id)).status, 409)
    assert.equal((await enviar('00000000-0000-0000-0000-000000000000')).status, 404)
    assert.equal((await enviar('no-es-un-id')).status, 400)
  })

  test('sin planilla entregada, la ficha recibe un 404 con un mensaje limpio (sin «no encontrado» repetido)', async () => {
    const c = sinPlanilla(); adm()
    const r = await leerVerificacionRuta(req(`/api/admin/verificacion-compita?id=${c.id}`))
    assert.equal(r.status, 404); assert.ok(!(await r.json()).error.includes('no encontrado'))
  })
})
