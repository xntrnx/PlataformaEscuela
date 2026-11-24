-- =====================================================================
-- Plataforma escolar · esquema v2 (se corre DESPUÉS de schema.sql del diagnóstico)
-- Supabase > SQL Editor > New query > pega todo > Run.
-- Roles: alumno, profesor, admin. Cada usuario pertenece a una escuela.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Tablas ----------
create table if not exists public.perfiles (
  id      uuid primary key references auth.users(id) on delete cascade,
  escuela text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  rol     text not null check (rol in ('alumno','profesor','admin')),
  nombre  text not null check (char_length(nombre) between 1 and 80),
  activo  boolean not null default true,
  creado  timestamptz not null default now()
);

create table if not exists public.cursos (
  id          uuid primary key default gen_random_uuid(),
  escuela     text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  nombre      text not null check (char_length(nombre) between 1 and 80),
  descripcion text check (char_length(descripcion) <= 500),
  creado      timestamptz not null default now()
);

create table if not exists public.unidades (
  id       uuid primary key default gen_random_uuid(),
  curso_id uuid not null references public.cursos(id) on delete cascade,
  orden    int  not null default 1,
  titulo   text not null check (char_length(titulo) between 1 and 120)
);

create table if not exists public.grupos (
  id          uuid primary key default gen_random_uuid(),
  escuela     text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  curso_id    uuid not null references public.cursos(id) on delete restrict,
  nombre      text not null check (char_length(nombre) between 1 and 80),
  profesor_id uuid references public.perfiles(id) on delete set null,
  inicio      date,
  activo      boolean not null default true,
  creado      timestamptz not null default now()
);

create table if not exists public.grupo_alumnos (
  grupo_id  uuid not null references public.grupos(id) on delete cascade,
  alumno_id uuid not null references public.perfiles(id) on delete cascade,
  primary key (grupo_id, alumno_id)
);

create table if not exists public.unidades_completadas (
  grupo_id   uuid not null references public.grupos(id) on delete cascade,
  unidad_id  uuid not null references public.unidades(id) on delete cascade,
  completada timestamptz not null default now(),
  primary key (grupo_id, unidad_id)
);

create table if not exists public.tareas (
  id            uuid primary key default gen_random_uuid(),
  grupo_id      uuid not null references public.grupos(id) on delete cascade,
  titulo        text not null check (char_length(titulo) between 1 and 120),
  instrucciones text check (char_length(instrucciones) <= 2000),
  tipo          text not null default 'cualquiera' check (tipo in ('pdf','audio','cualquiera')),
  fecha_limite  timestamptz,
  puntos        int not null default 10 check (puntos between 1 and 1000),
  creado        timestamptz not null default now()
);

create table if not exists public.entregas (
  id             uuid primary key default gen_random_uuid(),
  tarea_id       uuid not null references public.tareas(id) on delete cascade,
  alumno_id      uuid not null references public.perfiles(id) on delete cascade,
  archivo        text not null,
  nombre_archivo text not null check (char_length(nombre_archivo) <= 200),
  enviado        timestamptz not null default now(),
  calificacion   numeric(6,2),
  comentario     text check (char_length(comentario) <= 1000),
  calificado     timestamptz,
  unique (tarea_id, alumno_id)
);

create table if not exists public.examenes (
  id       uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  titulo   text not null check (char_length(titulo) between 1 and 120),
  fecha    date,
  puntos   int not null default 100 check (puntos between 1 and 1000),
  creado   timestamptz not null default now()
);

create table if not exists public.calificaciones_examen (
  examen_id  uuid not null references public.examenes(id) on delete cascade,
  alumno_id  uuid not null references public.perfiles(id) on delete cascade,
  puntaje    numeric(6,2) not null,
  comentario text check (char_length(comentario) <= 1000),
  primary key (examen_id, alumno_id)
);

create table if not exists public.pagos (
  id           uuid primary key default gen_random_uuid(),
  escuela      text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  alumno_id    uuid references public.perfiles(id) on delete set null,
  concepto     text not null check (char_length(concepto) between 1 and 120),
  monto        numeric(10,2) not null check (monto >= 0),
  fecha_limite date,
  pagado       date,
  metodo       text check (metodo in ('efectivo','transferencia','tarjeta','otro')),
  creado       timestamptz not null default now()
);

create index if not exists grupos_profesor on public.grupos (profesor_id);
create index if not exists ga_alumno on public.grupo_alumnos (alumno_id);
create index if not exists tareas_grupo on public.tareas (grupo_id);
create index if not exists examenes_grupo on public.examenes (grupo_id);
create index if not exists pagos_escuela on public.pagos (escuela, fecha_limite);

-- ---------- Funciones de apoyo (no exponen datos) ----------
create or replace function public.mi_escuela() returns text
language sql stable security definer set search_path = public as $$
  select escuela from public.perfiles where id = auth.uid() and activo;
$$;
create or replace function public.mi_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from public.perfiles where id = auth.uid() and activo;
$$;
create or replace function public.es_admin(esc text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo and rol = 'admin' and escuela = esc);
$$;
create or replace function public.escuela_grupo(g uuid) returns text
language sql stable security definer set search_path = public as $$
  select escuela from public.grupos where id = g;
$$;
create or replace function public.profe_de(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.grupos where id = g and profesor_id = auth.uid());
$$;
create or replace function public.alumno_de(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.grupo_alumnos where grupo_id = g and alumno_id = auth.uid());
$$;
create or replace function public.ve_grupo(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.profe_de(g) or public.alumno_de(g) or public.es_admin(public.escuela_grupo(g));
$$;
create or replace function public.maneja_grupo(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.profe_de(g) or public.es_admin(public.escuela_grupo(g));
$$;
create or replace function public.grupo_tarea(t uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select grupo_id from public.tareas where id = t;
$$;
create or replace function public.grupo_examen(e uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select grupo_id from public.examenes where id = e;
$$;

-- El panel de prospectos del diagnóstico ahora también acepta admins de la plataforma
create or replace function public.es_staff(esc text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and escuela = esc)
      or public.es_admin(esc);
$$;

-- Un alumno no puede cambiar su calificación ni re-subir algo ya calificado
create or replace function public.proteger_entrega() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.maneja_grupo(public.grupo_tarea(new.tarea_id)) then
    if new.calificacion is distinct from old.calificacion then new.calificado := now(); end if;
    return new;
  end if;
  if old.calificacion is not null then
    raise exception 'Esta tarea ya fue calificada';
  end if;
  new.calificacion := old.calificacion; new.comentario := old.comentario; new.calificado := old.calificado;
  new.alumno_id := old.alumno_id; new.tarea_id := old.tarea_id; new.enviado := now();
  return new;
end $$;
drop trigger if exists proteger_entrega on public.entregas;
create trigger proteger_entrega before update on public.entregas
  for each row execute function public.proteger_entrega();

create or replace function public.limpiar_entrega_nueva() returns trigger
language plpgsql as $$
begin
  if not public.maneja_grupo(public.grupo_tarea(new.tarea_id)) then
    new.calificacion := null; new.comentario := null; new.calificado := null; new.enviado := now();
  end if;
  return new;
end $$;
drop trigger if exists limpiar_entrega_nueva on public.entregas;
create trigger limpiar_entrega_nueva before insert on public.entregas
  for each row execute function public.limpiar_entrega_nueva();

-- ---------- Seguridad por filas ----------
do $$ declare t text; begin
  foreach t in array array['perfiles','cursos','unidades','grupos','grupo_alumnos','unidades_completadas',
                           'tareas','entregas','examenes','calificaciones_examen','pagos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Limpia políticas previas de este esquema para poder volver a correrlo
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and policyname like 'p2\_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- perfiles: cada quien se ve a sí mismo; alumnos ven a los profesores; profesores y admin ven a toda su escuela.
-- Solo el admin edita (las altas las hace la función crear-usuario).
create policy p2_perfiles_sel on public.perfiles for select to authenticated using (
  id = auth.uid()
  or (escuela = public.mi_escuela() and (rol = 'profesor' or public.mi_rol() in ('profesor','admin')))
);
create policy p2_perfiles_upd on public.perfiles for update to authenticated
  using (public.es_admin(escuela)) with check (public.es_admin(escuela));

-- cursos y unidades: lectura en la escuela, escritura del admin
create policy p2_cursos_sel on public.cursos for select to authenticated using (escuela = public.mi_escuela());
create policy p2_cursos_all on public.cursos for all to authenticated using (public.es_admin(escuela)) with check (public.es_admin(escuela));
create policy p2_unid_sel on public.unidades for select to authenticated
  using (exists (select 1 from public.cursos c where c.id = curso_id and c.escuela = public.mi_escuela()));
create policy p2_unid_all on public.unidades for all to authenticated
  using (exists (select 1 from public.cursos c where c.id = curso_id and public.es_admin(c.escuela)))
  with check (exists (select 1 from public.cursos c where c.id = curso_id and public.es_admin(c.escuela)));

-- grupos y miembros
create policy p2_grupos_sel on public.grupos for select to authenticated using (public.ve_grupo(id));
create policy p2_grupos_all on public.grupos for all to authenticated using (public.es_admin(escuela)) with check (public.es_admin(escuela));
create policy p2_ga_sel on public.grupo_alumnos for select to authenticated
  using (alumno_id = auth.uid() or public.maneja_grupo(grupo_id));
create policy p2_ga_all on public.grupo_alumnos for all to authenticated
  using (public.es_admin(public.escuela_grupo(grupo_id))) with check (public.es_admin(public.escuela_grupo(grupo_id)));

-- avance por unidades: lo marca el profesor (o el admin)
create policy p2_uc_sel on public.unidades_completadas for select to authenticated using (public.ve_grupo(grupo_id));
create policy p2_uc_ins on public.unidades_completadas for insert to authenticated with check (public.maneja_grupo(grupo_id));
create policy p2_uc_del on public.unidades_completadas for delete to authenticated using (public.maneja_grupo(grupo_id));

-- tareas y exámenes
create policy p2_tareas_sel on public.tareas for select to authenticated using (public.ve_grupo(grupo_id));
create policy p2_tareas_ins on public.tareas for insert to authenticated with check (public.maneja_grupo(grupo_id));
create policy p2_tareas_upd on public.tareas for update to authenticated using (public.maneja_grupo(grupo_id)) with check (public.maneja_grupo(grupo_id));
create policy p2_tareas_del on public.tareas for delete to authenticated using (public.maneja_grupo(grupo_id));
create policy p2_ex_sel on public.examenes for select to authenticated using (public.ve_grupo(grupo_id));
create policy p2_ex_ins on public.examenes for insert to authenticated with check (public.maneja_grupo(grupo_id));
create policy p2_ex_upd on public.examenes for update to authenticated using (public.maneja_grupo(grupo_id)) with check (public.maneja_grupo(grupo_id));
create policy p2_ex_del on public.examenes for delete to authenticated using (public.maneja_grupo(grupo_id));

-- entregas: el alumno sube y ve las suyas; el profesor del grupo las ve y califica
create policy p2_ent_sel on public.entregas for select to authenticated
  using (alumno_id = auth.uid() or public.maneja_grupo(public.grupo_tarea(tarea_id)));
create policy p2_ent_ins on public.entregas for insert to authenticated
  with check (alumno_id = auth.uid() and public.alumno_de(public.grupo_tarea(tarea_id)));
create policy p2_ent_upd on public.entregas for update to authenticated
  using (alumno_id = auth.uid() or public.maneja_grupo(public.grupo_tarea(tarea_id)))
  with check (alumno_id = auth.uid() or public.maneja_grupo(public.grupo_tarea(tarea_id)));
create policy p2_ent_del on public.entregas for delete to authenticated
  using (public.maneja_grupo(public.grupo_tarea(tarea_id)));

-- calificaciones de examen
create policy p2_ce_sel on public.calificaciones_examen for select to authenticated
  using (alumno_id = auth.uid() or public.maneja_grupo(public.grupo_examen(examen_id)));
create policy p2_ce_all on public.calificaciones_examen for all to authenticated
  using (public.maneja_grupo(public.grupo_examen(examen_id))) with check (public.maneja_grupo(public.grupo_examen(examen_id)));

-- pagos: el admin maneja todo; el alumno solo ve los suyos
create policy p2_pagos_sel on public.pagos for select to authenticated using (alumno_id = auth.uid() or public.es_admin(escuela));
create policy p2_pagos_all on public.pagos for all to authenticated using (public.es_admin(escuela)) with check (public.es_admin(escuela));

-- ---------- Archivos de entregas (privado, máx. 25 MB, solo PDF y audio) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entregas', 'entregas', false, 26214400,
        array['application/pdf','audio/mpeg','audio/mp3','audio/mp4','audio/m4a','audio/x-m4a','audio/aac',
              'audio/wav','audio/x-wav','audio/webm','audio/ogg'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Ruta de cada archivo: <grupo_id>/<tarea_id>/<alumno_id>/<archivo>
drop policy if exists p2_obj_ins on storage.objects;
create policy p2_obj_ins on storage.objects for insert to authenticated with check (
  bucket_id = 'entregas'
  and (storage.foldername(name))[3] = auth.uid()::text
  and public.alumno_de(((storage.foldername(name))[1])::uuid)
  and public.grupo_tarea(((storage.foldername(name))[2])::uuid) = ((storage.foldername(name))[1])::uuid
);
drop policy if exists p2_obj_sel on storage.objects;
create policy p2_obj_sel on storage.objects for select to authenticated using (
  bucket_id = 'entregas'
  and ((storage.foldername(name))[3] = auth.uid()::text
       or public.maneja_grupo(((storage.foldername(name))[1])::uuid))
);
drop policy if exists p2_obj_del on storage.objects;
create policy p2_obj_del on storage.objects for delete to authenticated using (
  bucket_id = 'entregas'
  and ((storage.foldername(name))[3] = auth.uid()::text
       or public.maneja_grupo(((storage.foldername(name))[1])::uuid))
);

-- ---------- Primer administrador ----------
-- 1) Crea tu usuario en Authentication > Users > Add user.
-- 2) Corre esto con tu correo y el código de la escuela:
-- insert into public.perfiles (id, escuela, rol, nombre)
-- select id, 'SB', 'admin', 'Administración' from auth.users where email = 'tu@correo.mx'
-- on conflict (id) do update set rol = 'admin';
-- Los demás usuarios (alumnos y profesores) se crean desde la app.
