-- =====================================================================
-- v9: docencia
--   1) Plazos de entrega de las tareas (apertura, fecha y hora límite, entregas tardías)
--   2) Clases en línea que agenda el profesor (meta: 3 por semana por curso)
--   3) Exámenes de opción múltiple con calificación automática
--   4) Cupos: inscritos y alumnos en espera por curso, y lista de espera
-- Se corre DESPUÉS de schema_v8_contratacion.sql. Se puede volver a correr sin romper nada.
-- =====================================================================

-- =====================================================================
-- 1) Plazos de entrega
-- =====================================================================
-- fecha_limite ya existía (ahora con hora). Se agrega cuándo abre la entrega y si se aceptan entregas tarde.
alter table public.tareas add column if not exists abre timestamptz;
alter table public.tareas add column if not exists permitir_tarde boolean not null default true;
alter table public.tareas drop constraint if exists tareas_plazo_valido;
alter table public.tareas add constraint tareas_plazo_valido
  check (abre is null or fecha_limite is null or abre < fecha_limite);

-- ¿Se pueden recibir entregas de esta tarea ahora mismo?
create or replace function public.entrega_abierta(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (abre is null or abre <= now())
                          and (permitir_tarde or fecha_limite is null or fecha_limite >= now())
                     from public.tareas where id = t), false);
$$;

-- Un alumno no puede entregar ni reemplazar su archivo fuera del plazo (el profesor sí puede calificar siempre;
-- sin sesión, es decir el servidor o el editor SQL, tampoco se bloquea)
create or replace function public.validar_plazo_entrega() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.maneja_grupo(public.grupo_tarea(new.tarea_id)) then return new; end if;
  if not public.entrega_abierta(new.tarea_id) then
    raise exception 'El plazo de esta tarea ya cerró o todavía no abre';
  end if;
  return new;
end $$;
drop trigger if exists validar_plazo_entrega on public.entregas;
create trigger validar_plazo_entrega before insert or update on public.entregas
  for each row execute function public.validar_plazo_entrega();

-- Lo mismo para el archivo: no se puede ni subir al almacenamiento fuera de plazo
drop policy if exists p2_obj_ins on storage.objects;
create policy p2_obj_ins on storage.objects for insert to authenticated with check (
  bucket_id = 'entregas'
  and (storage.foldername(name))[3] = auth.uid()::text
  and public.alumno_de(((storage.foldername(name))[1])::uuid)
  and public.grupo_tarea(((storage.foldername(name))[2])::uuid) = ((storage.foldername(name))[1])::uuid
  and public.entrega_abierta(((storage.foldername(name))[2])::uuid)
);

-- =====================================================================
-- 2) Clases en línea
-- =====================================================================
alter table public.grupos add column if not exists clases_por_semana int not null default 3
  check (clases_por_semana between 1 and 7);

create table if not exists public.clases_online (
  id           uuid primary key default gen_random_uuid(),
  grupo_id     uuid not null references public.grupos(id) on delete cascade,
  inicia       timestamptz not null,
  duracion_min int not null default 60 check (duracion_min between 15 and 240),
  tema         text check (char_length(tema) <= 120),
  enlace       text not null check (enlace ~ '^https://[^[:space:]]+$' and char_length(enlace) <= 500),
  notas        text check (char_length(notas) <= 500),
  estado       text not null default 'programada' check (estado in ('programada','cancelada')),
  creado_por   uuid references public.perfiles(id) on delete set null default auth.uid(),
  creado       timestamptz not null default now()
);
create index if not exists clases_online_grupo on public.clases_online (grupo_id, inicia);

alter table public.clases_online enable row level security;
revoke all on public.clases_online from anon, authenticated;
grant select, insert, update, delete on public.clases_online to authenticated;
drop policy if exists p9_cl_sel on public.clases_online;
create policy p9_cl_sel on public.clases_online for select to authenticated using (public.ve_grupo(grupo_id));
drop policy if exists p9_cl_ins on public.clases_online;
create policy p9_cl_ins on public.clases_online for insert to authenticated with check (public.maneja_grupo(grupo_id));
drop policy if exists p9_cl_upd on public.clases_online;
create policy p9_cl_upd on public.clases_online for update to authenticated
  using (public.maneja_grupo(grupo_id)) with check (public.maneja_grupo(grupo_id));
drop policy if exists p9_cl_del on public.clases_online;
create policy p9_cl_del on public.clases_online for delete to authenticated using (public.maneja_grupo(grupo_id));

-- =====================================================================
-- 3) Exámenes de opción múltiple con calificación automática
-- =====================================================================
alter table public.examenes add column if not exists automatico boolean not null default false;
alter table public.examenes add column if not exists publicado boolean not null default false;
alter table public.examenes add column if not exists cierra timestamptz;
alter table public.examenes add column if not exists mostrar_respuestas boolean not null default true;

create table if not exists public.examen_preguntas (
  id        uuid primary key default gen_random_uuid(),
  examen_id uuid not null references public.examenes(id) on delete cascade,
  orden     int  not null default 1,
  enunciado text not null check (char_length(enunciado) between 1 and 1000),
  puntos    numeric(6,2) not null default 1 check (puntos > 0 and puntos <= 1000)
);
create table if not exists public.examen_opciones (
  id          uuid primary key default gen_random_uuid(),
  pregunta_id uuid not null references public.examen_preguntas(id) on delete cascade,
  orden       int  not null default 1,
  texto       text not null check (char_length(texto) between 1 and 500)
);
-- La respuesta correcta vive APARTE para que ningún alumno pueda leerla: solo el profesor del grupo y la administración
create table if not exists public.examen_claves (
  pregunta_id uuid primary key references public.examen_preguntas(id) on delete cascade,
  opcion_id   uuid not null references public.examen_opciones(id) on delete cascade
);
create table if not exists public.examen_intentos (
  id        uuid primary key default gen_random_uuid(),
  examen_id uuid not null references public.examenes(id) on delete cascade,
  alumno_id uuid not null references public.perfiles(id) on delete cascade,
  enviado   timestamptz not null default now(),
  aciertos  int not null default 0,
  total     int not null default 0,
  puntaje   numeric(6,2) not null default 0,
  unique (examen_id, alumno_id)
);
create table if not exists public.examen_respuestas (
  intento_id  uuid not null references public.examen_intentos(id) on delete cascade,
  pregunta_id uuid not null references public.examen_preguntas(id) on delete cascade,
  opcion_id   uuid references public.examen_opciones(id) on delete set null,
  correcta    boolean not null,
  primary key (intento_id, pregunta_id)
);
create index if not exists examen_preguntas_examen on public.examen_preguntas (examen_id, orden);
create index if not exists examen_opciones_pregunta on public.examen_opciones (pregunta_id, orden);
create index if not exists examen_intentos_alumno on public.examen_intentos (alumno_id);

-- Funciones de apoyo para las reglas de acceso
create or replace function public.examen_de_pregunta(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select examen_id from public.examen_preguntas where id = p;
$$;
create or replace function public.examen_con_intentos(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.examen_intentos where examen_id = e);
$$;
-- Los alumnos solo ven las preguntas de un examen ya publicado en su grupo
create or replace function public.examen_visible(e uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.examenes x
                  where x.id = e and (public.maneja_grupo(x.grupo_id) or (public.alumno_de(x.grupo_id) and x.publicado)));
$$;

alter table public.examen_preguntas  enable row level security;
alter table public.examen_opciones   enable row level security;
alter table public.examen_claves     enable row level security;
alter table public.examen_intentos   enable row level security;
alter table public.examen_respuestas enable row level security;
revoke all on public.examen_preguntas, public.examen_opciones, public.examen_claves,
              public.examen_intentos, public.examen_respuestas from anon, authenticated;
grant select on public.examen_preguntas, public.examen_opciones, public.examen_claves,
                public.examen_intentos, public.examen_respuestas to authenticated;
grant update (orden) on public.examen_preguntas to authenticated;   -- reordenar; el contenido se guarda con guardar_pregunta()
grant delete on public.examen_preguntas to authenticated;
grant delete on public.examen_intentos to authenticated;            -- el profesor puede permitir un nuevo intento

drop policy if exists p9_pre_sel on public.examen_preguntas;
create policy p9_pre_sel on public.examen_preguntas for select to authenticated using (public.examen_visible(examen_id));
drop policy if exists p9_pre_upd on public.examen_preguntas;
create policy p9_pre_upd on public.examen_preguntas for update to authenticated
  using (public.maneja_grupo(public.grupo_examen(examen_id)) and not public.examen_con_intentos(examen_id))
  with check (public.maneja_grupo(public.grupo_examen(examen_id)) and not public.examen_con_intentos(examen_id));
drop policy if exists p9_pre_del on public.examen_preguntas;
create policy p9_pre_del on public.examen_preguntas for delete to authenticated
  using (public.maneja_grupo(public.grupo_examen(examen_id)) and not public.examen_con_intentos(examen_id));

drop policy if exists p9_opc_sel on public.examen_opciones;
create policy p9_opc_sel on public.examen_opciones for select to authenticated
  using (public.examen_visible(public.examen_de_pregunta(pregunta_id)));

drop policy if exists p9_cla_sel on public.examen_claves;
create policy p9_cla_sel on public.examen_claves for select to authenticated
  using (public.maneja_grupo(public.grupo_examen(public.examen_de_pregunta(pregunta_id))));

drop policy if exists p9_int_sel on public.examen_intentos;
create policy p9_int_sel on public.examen_intentos for select to authenticated
  using (alumno_id = auth.uid() or public.maneja_grupo(public.grupo_examen(examen_id)));
drop policy if exists p9_int_del on public.examen_intentos;
create policy p9_int_del on public.examen_intentos for delete to authenticated
  using (public.maneja_grupo(public.grupo_examen(examen_id)));

-- Las respuestas por pregunta las ve el profesor; el alumno las revisa con revisar_examen() si el profesor lo permite
drop policy if exists p9_res_sel on public.examen_respuestas;
create policy p9_res_sel on public.examen_respuestas for select to authenticated
  using (public.maneja_grupo(public.grupo_examen(public.examen_de_pregunta(pregunta_id))));

-- Un examen automático no se publica sin preguntas
create or replace function public.validar_publicacion_examen() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.automatico and new.publicado
     and not exists (select 1 from public.examen_preguntas where examen_id = new.id) then
    raise exception 'Agrega al menos una pregunta antes de publicar el examen';
  end if;
  return new;
end $$;
drop trigger if exists validar_publicacion_examen on public.examenes;
create trigger validar_publicacion_examen before insert or update on public.examenes
  for each row execute function public.validar_publicacion_examen();

-- Crea o edita una pregunta con sus opciones y su respuesta correcta, todo junto
-- p_opciones: [{"texto": "...", "correcta": true|false}, ...] (de 2 a 6, exactamente una correcta)
create or replace function public.guardar_pregunta(p_examen uuid, p_pregunta uuid, p_enunciado text, p_puntos numeric, p_opciones jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  g uuid; pid uuid; n int; i int; o jsonb; oid uuid; clave uuid; marcadas int := 0; texto text;
begin
  select grupo_id into g from public.examenes where id = p_examen and automatico;
  if g is null or not public.maneja_grupo(g) then
    raise exception 'No puedes editar las preguntas de este examen';
  end if;
  if public.examen_con_intentos(p_examen) then
    raise exception 'Este examen ya tiene respuestas de alumnos: ya no se pueden cambiar sus preguntas';
  end if;
  p_enunciado := btrim(coalesce(p_enunciado, ''));
  if p_enunciado = '' or char_length(p_enunciado) > 1000 then
    raise exception 'La pregunta debe tener entre 1 y 1000 caracteres';
  end if;
  if coalesce(p_puntos, 0) <= 0 or p_puntos > 1000 then
    raise exception 'Los puntos de la pregunta deben ser mayores que cero';
  end if;
  if jsonb_typeof(p_opciones) is distinct from 'array' then raise exception 'Opciones inválidas'; end if;
  n := jsonb_array_length(p_opciones);
  if n < 2 or n > 6 then raise exception 'Cada pregunta lleva de 2 a 6 opciones'; end if;
  for i in 0 .. n - 1 loop
    o := p_opciones -> i;
    texto := btrim(coalesce(o ->> 'texto', ''));
    if texto = '' or char_length(texto) > 500 then
      raise exception 'Cada opción debe tener texto (máximo 500 caracteres)';
    end if;
    if coalesce((o ->> 'correcta')::boolean, false) then marcadas := marcadas + 1; end if;
  end loop;
  if marcadas <> 1 then raise exception 'Marca exactamente una opción correcta'; end if;

  if p_pregunta is null then
    insert into public.examen_preguntas (examen_id, orden, enunciado, puntos)
    values (p_examen, coalesce((select max(orden) from public.examen_preguntas where examen_id = p_examen), 0) + 1, p_enunciado, p_puntos)
    returning id into pid;
  else
    update public.examen_preguntas set enunciado = p_enunciado, puntos = p_puntos
     where id = p_pregunta and examen_id = p_examen returning id into pid;
    if pid is null then raise exception 'Pregunta no encontrada'; end if;
    delete from public.examen_opciones where pregunta_id = pid;   -- también borra su clave anterior
  end if;

  for i in 0 .. n - 1 loop
    o := p_opciones -> i;
    insert into public.examen_opciones (pregunta_id, orden, texto) values (pid, i + 1, btrim(o ->> 'texto')) returning id into oid;
    if coalesce((o ->> 'correcta')::boolean, false) then clave := oid; end if;
  end loop;
  insert into public.examen_claves (pregunta_id, opcion_id) values (pid, clave)
  on conflict (pregunta_id) do update set opcion_id = excluded.opcion_id;
  return pid;
end $$;

-- Resultado de un intento (uso interno). Con "mostrar_respuestas" apagado no revela cuál era la correcta.
create or replace function public.resultado_examen(p_intento uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'intento_id', i.id, 'examen_id', i.examen_id, 'enviado', i.enviado,
    'aciertos', i.aciertos, 'total', i.total, 'puntaje', i.puntaje, 'puntos', x.puntos,
    'revision', case when x.mostrar_respuestas then (
      select coalesce(jsonb_agg(jsonb_build_object(
               'pregunta_id', p.id, 'elegida', r.opcion_id, 'correcta_id', k.opcion_id, 'acierto', coalesce(r.correcta, false))
             order by p.orden), '[]'::jsonb)
        from public.examen_preguntas p
        left join public.examen_respuestas r on r.pregunta_id = p.id and r.intento_id = i.id
        left join public.examen_claves k on k.pregunta_id = p.id
       where p.examen_id = i.examen_id) else null end)
    from public.examen_intentos i join public.examenes x on x.id = i.examen_id
   where i.id = p_intento;
$$;

-- El alumno entrega sus respuestas ({"<pregunta_id>": "<opcion_id>", ...}); el servidor califica y guarda la nota
create or replace function public.entregar_examen(p_examen uuid, p_respuestas jsonb)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid(); ex public.examenes; r record; elegida uuid; acierto boolean; iid uuid;
  ganados numeric := 0; maximo numeric := 0; n_ok int := 0; n_pre int := 0; nota numeric(6,2);
begin
  if yo is null then raise exception 'Inicia sesión para presentar el examen'; end if;
  select * into ex from public.examenes where id = p_examen;
  if not found or not ex.automatico or not ex.publicado or not public.alumno_de(ex.grupo_id) then
    raise exception 'Este examen no está disponible';
  end if;
  if ex.cierra is not null and ex.cierra < now() then raise exception 'El plazo para presentar este examen ya cerró'; end if;
  if not exists (select 1 from public.examen_preguntas where examen_id = ex.id) then
    raise exception 'Este examen todavía no tiene preguntas';
  end if;
  if jsonb_typeof(coalesce(p_respuestas, '{}'::jsonb)) <> 'object' then raise exception 'Respuestas inválidas'; end if;

  begin
    insert into public.examen_intentos (examen_id, alumno_id) values (ex.id, yo) returning id into iid;
  exception when unique_violation then
    raise exception 'Ya presentaste este examen';
  end;

  for r in select p.id, p.puntos, k.opcion_id as clave
             from public.examen_preguntas p left join public.examen_claves k on k.pregunta_id = p.id
            where p.examen_id = ex.id order by p.orden loop
    elegida := null;
    begin
      elegida := nullif(p_respuestas ->> r.id::text, '')::uuid;
    exception when invalid_text_representation then elegida := null;
    end;
    -- una opción que no es de esta pregunta cuenta como sin responder
    if elegida is not null and not exists (select 1 from public.examen_opciones where id = elegida and pregunta_id = r.id) then
      elegida := null;
    end if;
    acierto := elegida is not null and r.clave is not null and elegida = r.clave;
    n_pre := n_pre + 1;
    maximo := maximo + r.puntos;
    if acierto then n_ok := n_ok + 1; ganados := ganados + r.puntos; end if;
    insert into public.examen_respuestas (intento_id, pregunta_id, opcion_id, correcta) values (iid, r.id, elegida, acierto);
  end loop;

  nota := round(ganados / maximo * ex.puntos, 2);
  update public.examen_intentos set aciertos = n_ok, total = n_pre, puntaje = nota where id = iid;
  insert into public.calificaciones_examen (examen_id, alumno_id, puntaje, comentario)
  values (ex.id, yo, nota, format('Calificado automáticamente: %s de %s aciertos', n_ok, n_pre))
  on conflict (examen_id, alumno_id) do update set puntaje = excluded.puntaje, comentario = excluded.comentario;
  return public.resultado_examen(iid);
end $$;

-- El alumno vuelve a ver su resultado (null si todavía no lo presenta)
create or replace function public.revisar_examen(p_examen uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.resultado_examen(id) from public.examen_intentos where examen_id = p_examen and alumno_id = auth.uid();
$$;

-- =====================================================================
-- 4) Cupos y lista de espera
-- =====================================================================
create table if not exists public.lista_espera (
  id       uuid primary key default gen_random_uuid(),
  escuela  text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  curso_id uuid not null references public.cursos(id) on delete cascade,
  grupo_id uuid references public.grupos(id) on delete set null,
  nombre   text not null check (char_length(nombre) between 2 and 80),
  telefono text check (telefono ~ '^[0-9]{10,13}$'),
  email    text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 200),
  nota     text check (char_length(nota) <= 300),
  estado   text not null default 'esperando' check (estado in ('esperando','contactado','inscrito','descartado')),
  creado   timestamptz not null default now(),
  check (telefono is not null or email is not null)
);
create index if not exists lista_espera_escuela on public.lista_espera (escuela, estado, creado desc);
create index if not exists lista_espera_curso on public.lista_espera (curso_id);

alter table public.lista_espera enable row level security;
revoke all on public.lista_espera from anon, authenticated;
grant select, insert, update, delete on public.lista_espera to authenticated;
drop policy if exists p9_esp_all on public.lista_espera;
create policy p9_esp_all on public.lista_espera for all to authenticated
  using (public.es_admin(escuela))
  with check (public.es_admin(escuela)
    and exists (select 1 from public.cursos c where c.id = curso_id and c.escuela = lista_espera.escuela)
    and (grupo_id is null or exists (select 1 from public.grupos g where g.id = grupo_id and g.curso_id = lista_espera.curso_id)));

-- Vistas para el panel de administración (solo las ve el admin de la escuela; respetan las reglas de acceso de quien consulta)
--   inscritos     = alumnos dentro del grupo
--   por_confirmar = contrataciones que aceptaron el contrato y esperan que se confirme su pago (transferencia, OXXO)
--   sin_terminar  = abrieron el pago con tarjeta y no lo terminaron
--   en_lista      = personas anotadas en la lista de espera
create or replace view public.ocupacion_grupos with (security_invoker = true) as
select g.id as grupo_id, g.escuela, g.curso_id, c.nombre as curso, g.nombre as grupo, g.tipo, g.activo,
       g.cupo, g.horario, g.inicio, g.inscripcion_abierta, g.clases_por_semana,
       (select count(*) from public.grupo_alumnos ga where ga.grupo_id = g.id)::int as inscritos,
       (select count(*) from public.solicitudes_inscripcion s
         where s.grupo_id = g.id and s.estado in ('esperando_pago','procesando'))::int as por_confirmar,
       (select count(*) from public.solicitudes_inscripcion s
         where s.grupo_id = g.id and s.estado = 'pendiente')::int as sin_terminar,
       (select count(*) from public.lista_espera l
         where l.grupo_id = g.id and l.estado in ('esperando','contactado'))::int as en_lista
  from public.grupos g join public.cursos c on c.id = g.curso_id
 where public.es_admin(g.escuela);

create or replace view public.ocupacion_cursos with (security_invoker = true) as
select c.id as curso_id, c.escuela, c.nombre as curso,
       count(og.grupo_id) filter (where og.activo)::int as grupos_activos,
       coalesce(sum(og.inscritos) filter (where og.activo), 0)::int as inscritos,
       coalesce(sum(og.por_confirmar) filter (where og.activo), 0)::int as por_confirmar,
       coalesce(sum(og.sin_terminar) filter (where og.activo), 0)::int as sin_terminar,
       (select count(*) from public.lista_espera l
         where l.curso_id = c.id and l.estado in ('esperando','contactado'))::int as en_lista,
       coalesce(sum(og.cupo) filter (where og.activo and og.cupo is not null), 0)::int as cupo,
       coalesce(sum(greatest(og.cupo - og.inscritos, 0)) filter (where og.activo and og.cupo is not null), 0)::int as lugares_libres,
       count(og.grupo_id) filter (where og.activo and og.cupo is null)::int as grupos_sin_limite
  from public.cursos c left join public.ocupacion_grupos og on og.curso_id = c.id
 where public.es_admin(c.escuela)
 group by c.id, c.escuela, c.nombre;

revoke all on public.ocupacion_grupos, public.ocupacion_cursos from anon, authenticated;
grant select on public.ocupacion_grupos, public.ocupacion_cursos to authenticated;

-- =====================================================================
-- Permisos de las funciones nuevas (como en v5: solo usuarios con sesión, nunca anónimos)
-- =====================================================================
do $$ declare f text; begin
  foreach f in array array['entrega_abierta(uuid)','examen_de_pregunta(uuid)','examen_con_intentos(uuid)','examen_visible(uuid)',
                           'guardar_pregunta(uuid,uuid,text,numeric,jsonb)','entregar_examen(uuid,jsonb)','revisar_examen(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
-- Funciones internas y de trigger: nadie las llama directamente
revoke execute on function public.resultado_examen(uuid) from public, anon, authenticated;
revoke execute on function public.validar_plazo_entrega() from public, anon, authenticated;
revoke execute on function public.validar_publicacion_examen() from public, anon, authenticated;
