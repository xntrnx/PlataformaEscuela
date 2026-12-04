import { Link, useParams } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useLoad, Cargando, Fallo, fecha } from "../../ui";
import { PanelEntregas } from "../../entregas";

// Enlace directo a las entregas de una tarea. El profesor normalmente las califica en la pestaña Tareas de su grupo.
export default function Entregas() {
  const { id } = useParams();
  const { data: t, error, loading, reload } = useLoad(() => q(supabase.from("tareas")
    .select("id, titulo, instrucciones, tipo, abre, fecha_limite, permitir_tarde, puntos, grupo:grupos(id, nombre, grupo_alumnos(alumno:perfiles(id, nombre))), entregas(id, alumno_id, archivo, nombre_archivo, enviado, calificacion, comentario, calificado)")
    .eq("id", id).single()), [id]);
  if (loading && !t) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const alumnos = t.grupo.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
  return (
    <>
      <p className="migas"><Link to={`/profesor/grupo/${t.grupo.id}`}>← {t.grupo.nombre}</Link></p>
      <h1>{t.titulo}</h1>
      <p className="soft">Entrega: {fecha(t.fecha_limite)} · {t.puntos} puntos</p>
      <section className="card"><PanelEntregas tarea={t} alumnos={alumnos} onCambio={reload} /></section>
    </>
  );
}
