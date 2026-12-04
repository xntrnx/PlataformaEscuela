-- =====================================================================
-- v5: endurecer funciones (recomendación del asesor de seguridad de Supabase)
-- Ya aplicado en el proyecto de English with Beatriz el 3 dic 2026.
-- =====================================================================

-- Funciones de apoyo para las reglas de acceso: solo usuarios con sesión, nunca anónimos
do $$ declare f text; begin
  foreach f in array array['mi_escuela()','mi_rol()','es_admin(text)','escuela_grupo(uuid)','profe_de(uuid)','alumno_de(uuid)',
                           've_grupo(uuid)','maneja_grupo(uuid)','grupo_tarea(uuid)','grupo_examen(uuid)','es_staff(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- Funciones de trigger: nadie las llama directamente
revoke execute on function public.proteger_entrega() from public, anon, authenticated;
revoke execute on function public.limpiar_entrega_nueva() from public, anon, authenticated;
alter function public.limpiar_entrega_nueva() set search_path = public;
