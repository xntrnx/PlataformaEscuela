-- =====================================================================
-- v11: clases 1 a 1 con precio a convenir
--   El alumno se registra sin pagar; el precio y las clases se acuerdan después con la escuela.
-- Se corre DESPUÉS de schema_v10_unidades.sql. Se puede volver a correr sin romper nada.
-- =====================================================================

-- Un registro 1 a 1 todavía no tiene número de clases
alter table public.solicitudes_inscripcion drop constraint if exists solicitud_servicio_valido;
alter table public.solicitudes_inscripcion add constraint solicitud_servicio_valido check (
  (tipo = 'grupal' and grupo_id is not null) or tipo = 'particular'
);

-- 'registrada' = se dio de alta sin pago
alter table public.solicitudes_inscripcion drop constraint if exists solicitudes_inscripcion_estado_check;
alter table public.solicitudes_inscripcion add constraint solicitudes_inscripcion_estado_check check (
  estado in ('pendiente','esperando_pago','procesando','pagada','cancelada','expirada','error','registrada')
);

-- Ya no hay precio por clase publicado
delete from public.tarifas where servicio = 'clase_particular';
