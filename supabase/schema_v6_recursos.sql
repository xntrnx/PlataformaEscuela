-- =====================================================================
-- v6: recursos descargables (libros, hojas de trabajo y otros PDF) por grupo
-- El profesor del grupo (o el admin) los sube; los alumnos del grupo los descargan.
-- =====================================================================

create table if not exists public.recursos (
  id             uuid primary key default gen_random_uuid(),
  grupo_id       uuid not null references public.grupos(id) on delete cascade,
  tarea_id       uuid references public.tareas(id) on delete set null,
  categoria      text not null default 'libro' check (categoria in ('libro','hoja','otro')),
  titulo         text not null check (char_length(titulo) between 1 and 120),
  descripcion    text check (char_length(descripcion) <= 500),
  archivo        text not null,
  nombre_archivo text not null check (char_length(nombre_archivo) <= 200),
  tamano         bigint,
  subido_por     uuid references public.perfiles(id) on delete set null default auth.uid(),
  creado         timestamptz not null default now()
);
create index if not exists recursos_grupo on public.recursos (grupo_id, creado desc);

alter table public.recursos enable row level security;
revoke all on public.recursos from anon;
grant select, insert, update, delete on public.recursos to authenticated;

drop policy if exists p6_rec_sel on public.recursos;
create policy p6_rec_sel on public.recursos for select to authenticated using (public.ve_grupo(grupo_id));
drop policy if exists p6_rec_ins on public.recursos;
create policy p6_rec_ins on public.recursos for insert to authenticated
  with check (public.maneja_grupo(grupo_id) and (tarea_id is null or public.grupo_tarea(tarea_id) = grupo_id));
drop policy if exists p6_rec_upd on public.recursos;
create policy p6_rec_upd on public.recursos for update to authenticated
  using (public.maneja_grupo(grupo_id))
  with check (public.maneja_grupo(grupo_id) and (tarea_id is null or public.grupo_tarea(tarea_id) = grupo_id));
drop policy if exists p6_rec_del on public.recursos;
create policy p6_rec_del on public.recursos for delete to authenticated using (public.maneja_grupo(grupo_id));

-- Archivos: bucket privado, solo PDF, máx. 50 MB. Ruta: <grupo_id>/<archivo>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recursos', 'recursos', false, 52428800, array['application/pdf'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists p6_rec_obj_sel on storage.objects;
create policy p6_rec_obj_sel on storage.objects for select to authenticated using (
  bucket_id = 'recursos' and public.ve_grupo(((storage.foldername(name))[1])::uuid)
);
drop policy if exists p6_rec_obj_ins on storage.objects;
create policy p6_rec_obj_ins on storage.objects for insert to authenticated with check (
  bucket_id = 'recursos' and public.maneja_grupo(((storage.foldername(name))[1])::uuid)
);
drop policy if exists p6_rec_obj_del on storage.objects;
create policy p6_rec_obj_del on storage.objects for delete to authenticated using (
  bucket_id = 'recursos' and public.maneja_grupo(((storage.foldername(name))[1])::uuid)
);
