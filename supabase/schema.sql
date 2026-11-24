-- =====================================================================
-- Diagnóstico de inglés · esquema para Supabase
-- Pega todo esto en Supabase > SQL Editor > New query > Run.
-- No guarda nombre, teléfono, correo ni IP. Solo eventos del embudo.
-- =====================================================================

-- 1) Eventos del embudo: la página pública solo puede INSERTAR aquí.
create table if not exists public.eventos (
  id          bigint generated always as identity primary key,
  creado      timestamptz not null default now(),
  escuela     text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  sesion      text not null check (sesion ~ '^[A-HJ-NP-Z2-9]{5}$'),
  paso        text not null check (paso in ('inicio','termino','whatsapp')),
  nivel       text check (nivel in ('PRI','INT','AVA')),
  puntaje     smallint check (puntaje between 0 and 9),
  objetivo    text check (objetivo in ('trabajo','viajes','examen','confianza','estudios')),
  urgencia    text check (urgencia in ('asap','mes','3meses','explorando')),
  temperatura text check (temperatura in ('CAL','TIB','FRI')),
  origen      text not null default 'web' check (origen ~ '^[A-Za-z0-9_-]{1,24}$'),
  unique (sesion, paso)          -- un evento por paso y sesión: evita duplicados
);
create index if not exists eventos_escuela_creado on public.eventos (escuela, creado desc);

-- 2) Quién puede ver el panel. Cada usuario pertenece a una escuela.
create table if not exists public.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  escuela text not null check (escuela ~ '^[A-Z0-9]{2,8}$')
);

-- 3) Inscripciones: la escuela marca qué código de sesión se inscribió.
create table if not exists public.inscripciones (
  sesion  text primary key check (sesion ~ '^[A-HJ-NP-Z2-9]{5}$'),
  escuela text not null check (escuela ~ '^[A-Z0-9]{2,8}$'),
  creado  timestamptz not null default now()
);

-- Función auxiliar: ¿el usuario actual es staff de esta escuela?
create or replace function public.es_staff(esc text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff where user_id = auth.uid() and escuela = esc);
$$;

-- ---------- Seguridad (Row Level Security) ----------
alter table public.eventos       enable row level security;
alter table public.staff         enable row level security;
alter table public.inscripciones enable row level security;

-- Quitar permisos por defecto y dar solo lo necesario
revoke all on public.eventos, public.staff, public.inscripciones from anon, authenticated;
grant insert on public.eventos to anon;
grant select on public.eventos to authenticated;
grant select on public.staff to authenticated;
grant select, insert, delete on public.inscripciones to authenticated;

-- eventos: cualquiera inserta (las restricciones de arriba filtran basura); solo staff lee lo suyo
drop policy if exists eventos_insert_publico on public.eventos;
create policy eventos_insert_publico on public.eventos
  for insert to anon with check (creado > now() - interval '5 minutes');
drop policy if exists eventos_select_staff on public.eventos;
create policy eventos_select_staff on public.eventos
  for select to authenticated using (public.es_staff(escuela));

-- staff: cada quien ve solo su propia fila
drop policy if exists staff_select_propio on public.staff;
create policy staff_select_propio on public.staff
  for select to authenticated using (user_id = auth.uid());

-- inscripciones: solo staff de esa escuela
drop policy if exists insc_select on public.inscripciones;
create policy insc_select on public.inscripciones
  for select to authenticated using (public.es_staff(escuela));
drop policy if exists insc_insert on public.inscripciones;
create policy insc_insert on public.inscripciones
  for insert to authenticated with check (public.es_staff(escuela));
drop policy if exists insc_delete on public.inscripciones;
create policy insc_delete on public.inscripciones
  for delete to authenticated using (public.es_staff(escuela));

-- =====================================================================
-- DESPUÉS de correr esto:
-- a) Authentication > Providers > Email: desactiva "Allow new users to sign up".
-- b) Authentication > Users > Add user: crea el usuario de la escuela.
-- c) Dale acceso a su escuela (cambia el correo y el código):
--    insert into public.staff (user_id, escuela)
--    select id, 'SB' from auth.users where email = 'escuela@ejemplo.mx';
-- =====================================================================
