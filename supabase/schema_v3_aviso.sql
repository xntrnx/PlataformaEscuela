-- =====================================================================
-- Plataforma escolar · v3: registro de aceptación del aviso de privacidad
-- Se corre DESPUÉS de schema_v2.sql. Supabase > SQL Editor > New query > pega todo > Run.
-- =====================================================================

alter table public.perfiles add column if not exists aviso_version  text;
alter table public.perfiles add column if not exists aviso_aceptado timestamptz;

-- El alumno registra su propia aceptación (no puede tocar ninguna otra columna)
create or replace function public.aceptar_aviso(version text) returns void
language sql security definer set search_path = public as $$
  update public.perfiles
     set aviso_version = left(version, 20), aviso_aceptado = now()
   where id = auth.uid();
$$;
revoke all on function public.aceptar_aviso(text) from public, anon;
grant execute on function public.aceptar_aviso(text) to authenticated;
