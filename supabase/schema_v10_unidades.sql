-- =====================================================================
-- v10: unidades, bitácora de planeación y clases 1 a 1
--   1) Las unidades son de cada grupo y las da de alta quien lo imparte (antes: del curso, las capturaba la administración)
--   2) Materiales y tareas se pueden ligar a una unidad
--   3) Bitácora de planeación de clases (no la ven los alumnos)
--   4) La administración crea el grupo de 1 de un alumno de clases 1 a 1
-- Se corre DESPUÉS de schema_v9_docencia.sql. Se puede volver a correr sin romper nada.
-- =====================================================================

-- =====================================================================
-- 1) Unidades por grupo
-- =====================================================================
-- curso_id se conserva (opcional) para no romper la versión del sitio publicada antes de esta migración.
-- Las unidades capturadas antes a nivel curso no se copian a los grupos.
alter table public.unidades add column if not exists grupo_id uuid references public.grupos(id) on delete cascade;
alter table public.unidades add column if not exists descripcion text check (char_length(descripcion) <= 1000);
alter table public.unidades alter column curso_id drop not null;
create index if not exists unidades_grupo on public.unidades (grupo_id, orden);

-- (id, grupo_id) único: así un material, tarea o planeación solo puede ligarse a una unidad de su mismo grupo
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'unidades_id_grupo') then
    alter table public.unidades add constraint unidades_id_grupo unique (id, grupo_id);
  end if;
end $$;

create or replace function public.grupo_unidad(u uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select grupo_id from public.unidades where id = u;
$$;

-- Ven las unidades quienes ven el grupo; solo las crea, cambia o borra quien lo imparte
drop policy if exists p2_unid_all on public.unidades;
drop policy if exists p2_unid_sel on public.unidades;
drop policy if exists p10_unid_sel on public.unidades;
create policy p10_unid_sel on public.unidades for select to authenticated using (public.ve_grupo(grupo_id));
drop policy if exists p10_unid_ins on public.unidades;
create policy p10_unid_ins on public.unidades for insert to authenticated with check (public.profe_de(grupo_id));
drop policy if exists p10_unid_upd on public.unidades;
create policy p10_unid_upd on public.unidades for update to authenticated
  using (public.profe_de(grupo_id)) with check (public.profe_de(grupo_id));
drop policy if exists p10_unid_del on public.unidades;
create policy p10_unid_del on public.unidades for delete to authenticated using (public.profe_de(grupo_id));

-- Marcar una unidad como terminada: quien imparte el grupo, y solo unidades de ese grupo
drop policy if exists p2_uc_ins on public.unidades_completadas;
create policy p2_uc_ins on public.unidades_completadas for insert to authenticated
  with check (public.profe_de(grupo_id) and public.grupo_unidad(unidad_id) = grupo_id);
drop policy if exists p2_uc_del on public.unidades_completadas;
create policy p2_uc_del on public.unidades_completadas for delete to authenticated using (public.profe_de(grupo_id));

-- =====================================================================
-- 2) Materiales y tareas de cada unidad (al borrar la unidad se conservan, sin unidad)
-- =====================================================================
alter table public.recursos add column if not exists unidad_id uuid;
alter table public.tareas add column if not exists unidad_id uuid;
do $$ declare t text; begin
  foreach t in array array['recursos','tareas'] loop
    if not exists (select 1 from pg_constraint where conname = t || '_unidad_del_grupo') then
      execute format('alter table public.%I add constraint %I foreign key (unidad_id, grupo_id) references public.unidades (id, grupo_id) on delete set null (unidad_id)', t, t || '_unidad_del_grupo');
    end if;
  end loop;
end $$;
create index if not exists recursos_unidad on public.recursos (unidad_id);
create index if not exists tareas_unidad on public.tareas (unidad_id);

-- =====================================================================
-- 3) Bitácora de planeación
-- =====================================================================
create table if not exists public.planeaciones (
  id            uuid primary key default gen_random_uuid(),
  grupo_id      uuid not null references public.grupos(id) on delete cascade,
  unidad_id     uuid,
  fecha         date not null default current_date,
  objetivo      text not null check (char_length(objetivo) between 1 and 300),
  actividades   text check (char_length(actividades) <= 4000),
  observaciones text check (char_length(observaciones) <= 2000),
  creado_por    uuid references public.perfiles(id) on delete set null default auth.uid(),
  creado        timestamptz not null default now(),
  actualizado   timestamptz not null default now(),
  constraint planeaciones_unidad_del_grupo foreign key (unidad_id, grupo_id)
    references public.unidades (id, grupo_id) on delete set null (unidad_id)
);
create index if not exists planeaciones_grupo on public.planeaciones (grupo_id, fecha desc);
create index if not exists planeaciones_unidad on public.planeaciones (unidad_id);

alter table public.planeaciones enable row level security;
revoke all on public.planeaciones from anon, authenticated;
grant select, insert, update, delete on public.planeaciones to authenticated;
-- La lee quien imparte el grupo y la administración; solo la escribe quien lo imparte
drop policy if exists p10_plan_sel on public.planeaciones;
create policy p10_plan_sel on public.planeaciones for select to authenticated using (public.maneja_grupo(grupo_id));
drop policy if exists p10_plan_ins on public.planeaciones;
create policy p10_plan_ins on public.planeaciones for insert to authenticated with check (public.profe_de(grupo_id));
drop policy if exists p10_plan_upd on public.planeaciones;
create policy p10_plan_upd on public.planeaciones for update to authenticated
  using (public.profe_de(grupo_id)) with check (public.profe_de(grupo_id));
drop policy if exists p10_plan_del on public.planeaciones;
create policy p10_plan_del on public.planeaciones for delete to authenticated using (public.profe_de(grupo_id));

-- =====================================================================
-- 4) Alta de un alumno 1 a 1: grupo de 1, el alumno y su plan de clases, todo o nada
-- =====================================================================
-- Un alumno tiene un solo plan 1 a 1 por escuela (así lo asume también la inscripción en línea)
create unique index if not exists planes_particulares_alumno on public.planes_particulares (escuela, alumno_id);

create or replace function public.crear_grupo_particular(
  p_alumno uuid, p_profesor uuid default null, p_clases int default 0,
  p_curso uuid default null, p_horario text default null, p_modalidad text default 'en_linea')
returns uuid language plpgsql security definer set search_path = public as $$
declare
  a public.perfiles;
  v_curso uuid;
  v_grupo uuid;
begin
  select * into a from public.perfiles where id = p_alumno and rol = 'alumno';
  if a.id is null or not public.es_admin(a.escuela) then
    raise exception 'Solo la administración puede crear el grupo 1 a 1 de un alumno de su escuela';
  end if;
  if not a.activo then raise exception 'Ese alumno está inactivo'; end if;
  if p_clases is null or p_clases < 0 or p_clases > 200 then raise exception 'Las clases contratadas van de 0 a 200'; end if;
  if p_profesor is not null and not exists (
       select 1 from public.perfiles where id = p_profesor and escuela = a.escuela and activo and rol in ('profesor','admin')) then
    raise exception 'Elige un profesor activo de la escuela';
  end if;
  if exists (select 1 from public.planes_particulares where escuela = a.escuela and alumno_id = a.id) then
    raise exception 'Ese alumno ya tiene su grupo 1 a 1: edítalo en la lista de grupos';
  end if;

  if p_curso is not null then
    select id into v_curso from public.cursos where id = p_curso and escuela = a.escuela;
    if v_curso is null then raise exception 'Curso no encontrado'; end if;
  else
    -- mismo curso que usa la inscripción en línea
    select id into v_curso from public.cursos where escuela = a.escuela and nombre = 'Clases particulares 1 a 1' limit 1;
    if v_curso is null then
      insert into public.cursos (escuela, nombre, descripcion)
      values (a.escuela, 'Clases particulares 1 a 1', 'Plan personalizado diseñado a partir del diagnóstico del alumno')
      returning id into v_curso;
    end if;
  end if;

  insert into public.grupos (escuela, curso_id, nombre, profesor_id, tipo, precio, horario, modalidad)
  values (a.escuela, v_curso, left('1 a 1 · ' || a.nombre, 80), p_profesor, 'particular', null,
          nullif(btrim(coalesce(p_horario, '')), ''), p_modalidad)
  returning id into v_grupo;
  insert into public.grupo_alumnos (grupo_id, alumno_id) values (v_grupo, a.id);
  insert into public.planes_particulares (escuela, alumno_id, grupo_id, clases_contratadas)
  values (a.escuela, a.id, v_grupo, p_clases);
  return v_grupo;
end $$;

-- Permisos de las funciones nuevas (como en v5 y v9: solo usuarios con sesión, nunca anónimos)
revoke execute on function public.grupo_unidad(uuid) from public, anon;
grant execute on function public.grupo_unidad(uuid) to authenticated;
revoke execute on function public.crear_grupo_particular(uuid, uuid, int, uuid, text, text) from public, anon;
grant execute on function public.crear_grupo_particular(uuid, uuid, int, uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
