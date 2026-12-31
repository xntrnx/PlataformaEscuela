import { useState } from "react";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio } from "../../ui";
import { ListaRecursos } from "../../recursos";

async function cargar(uid) {
  const mias = await q(supabase.from("grupo_alumnos").select("grupo_id").eq("alumno_id", uid));
  const ids = mias.map((m) => m.grupo_id);
  if (!ids.length) return [];
  return q(supabase.from("grupos")
    .select("id, nombre, activo, curso:cursos(nombre), tareas(id, titulo), unidades!unidades_grupo_id_fkey(id, titulo), recursos(id, unidad_id, categoria, titulo, descripcion, archivo, nombre_archivo, tamano, creado, tarea_id)")
    .in("id", ids).order("activo", { ascending: false }).order("creado"));
}

export default function Materiales() {
  const { perfil } = useAuth();
  const { data, error, loading } = useLoad(() => cargar(perfil.id), [perfil.id]);
  const [buscar, setBuscar] = useState("");
  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const filtro = (r) => !buscar || (r.titulo + " " + (r.descripcion || "")).toLowerCase().includes(buscar.toLowerCase());
  const total = data.reduce((s, g) => s + g.recursos.length, 0);

  return (
    <>
      <header className="encabezado">
        <p className="eyebrow">Materiales</p>
        <h1>Libros y hojas de trabajo</h1>
        <p className="soft">Descarga los PDF que tus profesores publican para cada curso.</p>
      </header>
      {total > 6 && <input className="buscador" value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar material" aria-label="Buscar material" />}
      {!data.length && <section className="card"><Vacio>Todavía no estás inscrito en ningún grupo.</Vacio></section>}
      {data.map((g) => (
        <section className="card" key={g.id}>
          <h2 style={{ marginBottom: 2 }}>{g.curso?.nombre}</h2>
          <p className="soft">{g.nombre}</p>
          <ListaRecursos recursos={g.recursos.filter(filtro)} tareas={g.tareas} unidades={g.unidades} vacio={buscar ? "Nada coincide con tu búsqueda." : "Tu profesor todavía no ha publicado materiales en este curso."} />
        </section>
      ))}
    </>
  );
}
