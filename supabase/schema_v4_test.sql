-- =====================================================================
-- v4: el test de nivel ahora vive dentro de la plataforma (14 preguntas)
-- Se corre DESPUÉS de schema_v3_aviso.sql.
-- =====================================================================

-- El puntaje ya no es de 0 a 9: el test tiene 14 preguntas
alter table public.eventos drop constraint if exists eventos_puntaje_check;
alter table public.eventos add constraint eventos_puntaje_check check (puntaje between 0 and 50);

-- Si alguien con sesión abierta (por ejemplo, un admin probando) hace el test, también se registra
grant insert on public.eventos to authenticated;
drop policy if exists eventos_insert_sesion on public.eventos;
create policy eventos_insert_sesion on public.eventos
  for insert to authenticated with check (creado > now() - interval '5 minutes');
