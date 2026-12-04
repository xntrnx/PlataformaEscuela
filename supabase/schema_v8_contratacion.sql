-- =====================================================================
-- v8: embudo de contratación con contrato, clases particulares 1 a 1 y pago por transferencia
-- =====================================================================

-- Tarifas por escuela (el servidor calcula los montos con esto; nunca con lo que mande el navegador)
create table if not exists public.tarifas (
  escuela  text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  servicio text not null check (servicio in ('modulo','clase_particular')),
  monto    numeric(10,2) not null check (monto >= 0),
  primary key (escuela, servicio)
);
alter table public.tarifas enable row level security;
revoke all on public.tarifas from anon;
grant select, insert, update on public.tarifas to authenticated;
drop policy if exists p8_tar_sel on public.tarifas;
create policy p8_tar_sel on public.tarifas for select to authenticated using (escuela = public.mi_escuela());
drop policy if exists p8_tar_all on public.tarifas;
create policy p8_tar_all on public.tarifas for all to authenticated using (public.es_admin(escuela)) with check (public.es_admin(escuela));
insert into public.tarifas values ('EWB','modulo',1500), ('EWB','clase_particular',700) on conflict do nothing;

-- Grupos: tipo (grupal o particular), horario y modalidad; precio por defecto = un módulo-mes
alter table public.grupos add column if not exists tipo text not null default 'grupal' check (tipo in ('grupal','particular'));
alter table public.grupos add column if not exists horario text check (char_length(horario) <= 120);
alter table public.grupos add column if not exists modalidad text check (modalidad in ('presencial','en_linea','mixta'));
alter table public.grupos alter column precio set default 1500;
update public.grupos set precio = 1500 where precio is null and tipo = 'grupal';

-- Plan de cada alumno de clases particulares
create table if not exists public.planes_particulares (
  id                 uuid primary key default gen_random_uuid(),
  escuela            text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  alumno_id          uuid not null references public.perfiles(id) on delete cascade,
  grupo_id           uuid not null unique references public.grupos(id) on delete cascade,
  clases_contratadas int  not null default 0 check (clases_contratadas >= 0),
  clases_impartidas  int  not null default 0 check (clases_impartidas >= 0),
  diagnostico        jsonb,
  estrategia         text check (char_length(estrategia) <= 6000),
  actualizado        timestamptz not null default now()
);
alter table public.planes_particulares enable row level security;
revoke all on public.planes_particulares from anon;
grant select, update on public.planes_particulares to authenticated;
drop policy if exists p8_plan_sel on public.planes_particulares;
create policy p8_plan_sel on public.planes_particulares for select to authenticated
  using (alumno_id = auth.uid() or public.maneja_grupo(grupo_id));
drop policy if exists p8_plan_upd on public.planes_particulares;
create policy p8_plan_upd on public.planes_particulares for update to authenticated
  using (public.maneja_grupo(grupo_id)) with check (public.maneja_grupo(grupo_id));

-- Solicitudes: tipo de servicio, clases, diagnóstico, tutor y copia del contrato aceptado
alter table public.solicitudes_inscripcion alter column grupo_id drop not null;
alter table public.solicitudes_inscripcion add column if not exists tipo text not null default 'grupal' check (tipo in ('grupal','particular'));
alter table public.solicitudes_inscripcion add column if not exists clases int check (clases between 1 and 40);
alter table public.solicitudes_inscripcion add column if not exists diagnostico jsonb;
alter table public.solicitudes_inscripcion add column if not exists tutor_nombre text check (char_length(tutor_nombre) <= 80);
alter table public.solicitudes_inscripcion add column if not exists contrato_version text;
alter table public.solicitudes_inscripcion add column if not exists contrato_texto text check (char_length(contrato_texto) <= 40000);
alter table public.solicitudes_inscripcion add column if not exists contrato_aceptado timestamptz;
alter table public.solicitudes_inscripcion drop constraint if exists solicitud_servicio_valido;
alter table public.solicitudes_inscripcion add constraint solicitud_servicio_valido check (
  (tipo = 'grupal' and grupo_id is not null) or (tipo = 'particular' and clases is not null)
);

-- El test registra cuando alguien empieza a contratar
alter table public.eventos drop constraint if exists eventos_paso_check;
alter table public.eventos add constraint eventos_paso_check check (paso in ('inicio','termino','whatsapp','contratar'));

-- Datos públicos para el embudo: grupos abiertos (con horario) y tarifas
drop function if exists public.grupos_abiertos(text);
create function public.grupos_abiertos(esc text)
returns table (id uuid, nombre text, curso text, inicio date, precio numeric, lugares int, horario text, modalidad text)
language sql stable security definer set search_path = public as $$
  select g.id, g.nombre, c.nombre, g.inicio, g.precio,
         case when g.cupo is null then null
              else greatest(g.cupo - (select count(*) from public.grupo_alumnos ga where ga.grupo_id = g.id)::int, 0) end,
         g.horario, g.modalidad
    from public.grupos g join public.cursos c on c.id = g.curso_id
   where g.escuela = esc and g.tipo = 'grupal' and g.activo and g.inscripcion_abierta and g.precio is not null
   order by c.nombre, g.inicio nulls last, g.nombre;
$$;
revoke all on function public.grupos_abiertos(text) from public;
grant execute on function public.grupos_abiertos(text) to anon, authenticated;

create or replace function public.tarifas_publicas(esc text)
returns table (servicio text, monto numeric)
language sql stable security definer set search_path = public as $$
  select servicio, monto from public.tarifas where escuela = esc;
$$;
revoke all on function public.tarifas_publicas(text) from public;
grant execute on function public.tarifas_publicas(text) to anon, authenticated;
