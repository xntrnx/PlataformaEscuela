-- =====================================================================
-- v7: inscripción con pago en línea (Stripe) o confirmado por la administración
-- =====================================================================

-- Cada grupo puede abrirse a inscripciones con un precio y un cupo
alter table public.grupos add column if not exists precio numeric(10,2) check (precio >= 0);
alter table public.grupos add column if not exists inscripcion_abierta boolean not null default false;
alter table public.grupos add column if not exists cupo int check (cupo > 0);

-- Referencia del pago (sesión de Stripe, folio de transferencia…) y método OXXO
alter table public.pagos add column if not exists referencia text check (char_length(referencia) <= 200);
alter table public.pagos drop constraint if exists pagos_metodo_check;
alter table public.pagos add constraint pagos_metodo_check check (metodo in ('efectivo','transferencia','tarjeta','oxxo','otro'));

-- Solicitudes de inscripción: se crean al iniciar el pago y se completan al confirmarse
create table if not exists public.solicitudes_inscripcion (
  id                uuid primary key default gen_random_uuid(),
  escuela           text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  grupo_id          uuid not null references public.grupos(id) on delete restrict,
  nombre            text not null check (char_length(nombre) between 2 and 80),
  email             text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  telefono          text check (telefono ~ '^[0-9]{10,13}$'),
  sesion            text check (sesion ~ '^[A-HJ-NP-Z2-9]{5}$'),
  monto             numeric(10,2) not null check (monto >= 0),
  estado            text not null default 'pendiente'
                    check (estado in ('pendiente','esperando_pago','procesando','pagada','cancelada','expirada','error')),
  metodo            text,
  stripe_session_id text unique,
  alumno_id         uuid references public.perfiles(id) on delete set null,
  error             text,
  correo_enviado    boolean not null default false,
  acceso_enviado    timestamptz,
  creado            timestamptz not null default now(),
  pagado            timestamptz
);
create index if not exists solicitudes_escuela on public.solicitudes_inscripcion (escuela, creado desc);

alter table public.solicitudes_inscripcion enable row level security;
revoke all on public.solicitudes_inscripcion from anon;
grant select, update on public.solicitudes_inscripcion to authenticated;
drop policy if exists p7_sol_sel on public.solicitudes_inscripcion;
create policy p7_sol_sel on public.solicitudes_inscripcion for select to authenticated using (public.es_admin(escuela));
drop policy if exists p7_sol_upd on public.solicitudes_inscripcion;
create policy p7_sol_upd on public.solicitudes_inscripcion for update to authenticated
  using (public.es_admin(escuela)) with check (public.es_admin(escuela));

-- Lo único público: los grupos abiertos con su precio y lugares (sin datos de nadie)
create or replace function public.grupos_abiertos(esc text)
returns table (id uuid, nombre text, curso text, inicio date, precio numeric, lugares int)
language sql stable security definer set search_path = public as $$
  select g.id, g.nombre, c.nombre, g.inicio, g.precio,
         case when g.cupo is null then null
              else greatest(g.cupo - (select count(*) from public.grupo_alumnos ga where ga.grupo_id = g.id)::int, 0) end
    from public.grupos g join public.cursos c on c.id = g.curso_id
   where g.escuela = esc and g.activo and g.inscripcion_abierta and g.precio is not null
   order by c.nombre, g.inicio nulls last, g.nombre;
$$;
revoke all on function public.grupos_abiertos(text) from public;
grant execute on function public.grupos_abiertos(text) to anon, authenticated;

-- Solo para las funciones del servidor: encontrar una cuenta existente por correo
create or replace function public.usuario_por_correo(correo text) returns uuid
language sql stable security definer set search_path = public, auth as $$
  select id from auth.users where lower(email) = lower(correo) limit 1;
$$;
revoke all on function public.usuario_por_correo(text) from public, anon, authenticated;
grant execute on function public.usuario_por_correo(text) to service_role;
