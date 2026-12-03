import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isAdminEmail } from '@/lib/auth'
import { urlPublica } from '@/lib/site'

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl

  // Red de seguridad: si Supabase devuelve el enlace mágico a la raíz (?code=...) porque la URL de
  // retorno no está en su lista permitida, se reenvía al callback para completar el inicio de sesión.
  if (pathname === '/' && searchParams.has('code')) {
    const destino = urlPublica('/auth/callback', request)
    destino.searchParams.set('code', searchParams.get('code')!)
    return NextResponse.redirect(destino)
  }

  // QR de los flyers universitarios (impreso, no se puede cambiar): /?rol=compita#formulario → landing de reclutamiento.
  // Temporal (307) para que los navegadores no la guarden y el destino pueda cambiar.
  if (pathname === '/' && searchParams.get('rol') === 'compita') {
    return NextResponse.redirect(urlPublica('/se-compita', request), 307)
  }

  const isAdminRoute = pathname.startsWith('/admin') || pathname.startsWith('/panel')
  const isAreaCliente = pathname.startsWith('/dashboard') || pathname.startsWith('/compitas') || pathname.startsWith('/pago') || pathname.startsWith('/contrato')
  if (!isAdminRoute && !isAreaCliente) return NextResponse.next()

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Área de clientes: una cuenta bloqueada se expulsa en cada navegación (cierra su sesión y vuelve al login).
  // Los Server Components y las rutas de la API repiten la comprobación (getClienteActivo), esto es la primera barrera.
  if (isAreaCliente) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      // Sin sesión (por ejemplo el navegador interno de la app de correo): se va al login recordando a dónde iba,
      // para que tras entrar llegue justo ahí (antes caía en un login que olvidaba el destino y entraba en un ciclo).
      if (!user) return NextResponse.redirect(urlPublica(`/login?returnTo=${encodeURIComponent(pathname + request.nextUrl.search)}`, request))
      if (isAdminEmail(user.email ?? '')) return response
      const { data: fila } = await supabase.from('usuarios').select('plan, eliminada_en').eq('id', user.id).maybeSingle()
      // Una cuenta bloqueada o eliminada se expulsa en cada navegación (la eliminada también queda cerrada en el sistema de cuentas, esto es la primera barrera).
      if (fila?.plan === 'bloqueado' || fila?.eliminada_en) {
        await supabase.auth.signOut()
        const salida = NextResponse.redirect(urlPublica('/login?error=bloqueado', request))
        response.cookies.getAll().forEach((c) => salida.cookies.set(c))
        return salida
      }
    } catch (e) {
      console.error('[middleware] comprobación de cuenta bloqueada falló:', e)
    }
    return response
  }

  // Panel y administración: aquí solo se renueva la sesión (si el token venció, getSession lo renueva y deja las cookies nuevas) y se manda al login a quien
  // no tiene ninguna. NO decide acceso: la página y cada ruta de /api/admin vuelven a verificar al usuario contra Supabase (usuarioVerificado). Así la
  // pantalla hace UNA comprobación de red en vez de dos (cada una cuesta un viaje a Supabase Auth).
  const { data: { session } } = await supabase.auth.getSession()

  if (!session) return NextResponse.redirect(urlPublica(`/login?returnTo=${encodeURIComponent(pathname + request.nextUrl.search)}`, request))
  // Un colaborador no es administrador raíz pero puede entrar con permisos: cada página de /admin decide
  // con la guardia (actorDePagina / requireAdmin) y redirige si no corresponde. Aquí solo exigimos sesión.

  return response
}

export const config = {
  matcher: ['/', '/dashboard/:path*', '/compitas/:path*', '/pago/:path*', '/contrato/:path*', '/admin/:path*', '/panel/:path*'],
}
