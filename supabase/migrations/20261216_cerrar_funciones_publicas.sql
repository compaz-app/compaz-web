-- Seguridad: funciones SECURITY DEFINER que cualquiera con la llave pública de Supabase podía ejecutar por /rest/v1/rpc/ (aviso del analizador de Supabase, 2026-12-16).
-- Aplicada a compaz-prod el 2026-12-16. Seguro de repetir. Solo quita permisos y fija el search_path; no cambia datos ni lógica.
--
-- 1) Funciones que solo usan los disparadores (triggers). Un disparador no necesita que quien dispara tenga permiso de ejecución, así que se cierran para todos.
--    handle_new_user: crea la fila de `usuarios` cuando Supabase Auth crea un usuario (disparador on_auth_user_created).
--    proteger_columnas_usuario: protege columnas de `usuarios` (disparador del mismo nombre).
--    rls_auto_enable: función de evento sin disparador registrado; nadie debe llamarla desde la API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.proteger_columnas_usuario() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- 2) is_admin() la evalúan las políticas de seguridad por filas cuando un administrador consulta con su sesión (tiempo real del panel): `authenticated` SÍ la necesita.
--    El rol anónimo no. Pero esas políticas están declaradas para el rol «público» (incluye al anónimo) y, si el anónimo no puede ejecutar la función, leer tablas
--    con una política pública (p. ej. reseñas) fallaría en vez de ignorar la política de admin. Por eso primero se limitan las 6 políticas de admin a `authenticated`.
alter policy admin_emails_read on public.admin_emails to authenticated;
alter policy admin_flags_admin_read on public.admin_flags to authenticated;
alter policy mensajes_admin_read on public.mensajes to authenticated;
alter policy resenas_admin_read on public.resenas to authenticated;
alter policy resenas_admin_update on public.resenas to authenticated;
alter policy visitas_admin_read on public.visitas to authenticated;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- 3) search_path fijo en las funciones que no lo tenían (evita que un esquema ajeno sustituya objetos). Las referencias ya van con el esquema escrito (public.*, auth.*).
alter function public.handle_new_user() set search_path = public;
alter function public.is_admin() set search_path = public, pg_temp;
alter function public.ajustes_historial_inmutable() set search_path = public;
alter function public.equipo_historial_inmutable() set search_path = public;
alter function public.eventos_inmutables() set search_path = public;
alter function public.contratos_aceptados_solo_insertar() set search_path = public;

notify pgrst, 'reload schema';
