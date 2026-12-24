-- Botón «Ayuda» del portal: lo que el cliente le escribe al equipo y lo que el equipo le responde.
-- NO aplicada todavía. Solo agrega una tabla. Seguro de repetir. Aplicar ANTES de publicar la versión 1.16.0.
-- El texto vive SOLO aquí (la tarea del panel no lo copia): al eliminar la cuenta se borra de un único lugar.
create table if not exists public.mensajes_ayuda (
  id          uuid primary key default gen_random_uuid(),
  usuario_id  uuid not null references public.usuarios(id) on delete cascade,
  tema        text not null check (tema in ('visita', 'plan', 'pagina', 'sugerencia', 'otra')),
  autor       text not null check (autor in ('cliente', 'equipo')),
  texto       text not null check (char_length(texto) between 1 and 1500),
  -- La tarea de la Bandeja (admin_flags) a la que pertenece este mensaje.
  flag_id     uuid not null references public.admin_flags(id) on delete cascade,
  creado_en   timestamptz not null default now()
);
create index if not exists mensajes_ayuda_usuario_idx on public.mensajes_ayuda (usuario_id, creado_en desc);
create index if not exists mensajes_ayuda_flag_idx on public.mensajes_ayuda (flag_id);

-- Solo el servidor (llave de servicio). Ni el navegador ni el compita pueden leerla.
alter table public.mensajes_ayuda enable row level security;
revoke all on table public.mensajes_ayuda from anon, authenticated;
notify pgrst, 'reload schema';
