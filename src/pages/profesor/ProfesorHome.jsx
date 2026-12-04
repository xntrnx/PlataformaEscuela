import { Link } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Progress, Cargando, Fallo, Vacio, pct, uno } from "../../ui";

export default function ProfesorHome() {
  const { perfil } = useAuth();
  const { data, error, loading } = useLoad(async () => {
    let consulta = supabase.from("grupos")
      .select("id, nombre, activo, inicio, tipo, planes_particulares(clases_contratadas, clases_impartidas), curso:cursos(nombre, unidades(id)), unidades_completadas(unidad_id), grupo_alumnos(alumno_id), tareas(id, entregas(id, calificacion))")
      .order("activo", { ascending: false }).order("creado");
    if (perfil.rol === "profesor") consulta = consulta.eq("profesor_id", perfil.id);
    return q(consulta);
  }, [perfil.id]);

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;
  return (
    <>
      <header className="encabezado">
        <p className="eyebrow">Docencia</p>
        <h1>{perfil.rol === "admin" ? "Todos los grupos" : "Mis grupos"}</h1>
        <p className="soft">Entra a un grupo para marcar unidades, asignar tareas y calificar.</p>
      </header>
      {!data.length && <Vacio>No tienes grupos asignados. La administración los asigna desde su panel.</Vacio>}
      <div className="grid">
        {data.map((g) => {
          const porCalificar = g.tareas.reduce((s, t) => s + t.entregas.filter((e) => e.calificacion == null).length, 0);
          return (
            <Link key={g.id} to={`/profesor/grupo/${g.id}`} className="card tarjeta">
              <h2>{g.nombre}</h2>
              <p className="soft">{g.tipo === "particular" ? `1 a 1 · ${uno(g.planes_particulares)?.clases_impartidas ?? 0}/${uno(g.planes_particulares)?.clases_contratadas ?? 0} clases` : `${g.curso?.nombre} · ${g.grupo_alumnos.length} alumnos`}{!g.activo ? " · inactivo" : ""}</p>
              {g.tipo === "particular"
                ? <Progress value={pct(uno(g.planes_particulares)?.clases_impartidas || 0, uno(g.planes_particulares)?.clases_contratadas || 0)} label="Clases impartidas" />
                : <Progress value={pct(g.unidades_completadas.length, g.curso?.unidades.length || 0)} label="Avance del grupo" />}
              <p className={porCalificar ? "aviso-num" : "soft sm"}>{porCalificar ? `${porCalificar} entregas por calificar` : "Todo calificado"}</p>
            </Link>
          );
        })}
      </div>
    </>
  );
}
