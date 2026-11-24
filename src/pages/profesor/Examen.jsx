import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useLoad, Cargando, Fallo, Vacio, Accion, fecha } from "../../ui";

export default function Examen() {
  const { id } = useParams();
  const { data: ex, error, loading, reload } = useLoad(() => q(supabase.from("examenes")
    .select("id, titulo, fecha, puntos, grupo:grupos(id, nombre, grupo_alumnos(alumno:perfiles(id, nombre))), calificaciones_examen(alumno_id, puntaje, comentario)")
    .eq("id", id).single()), [id]);
  const [vals, setVals] = useState({});
  const [ok, setOk] = useState("");

  useEffect(() => {
    if (!ex) return;
    setVals(Object.fromEntries(ex.calificaciones_examen.map((c) => [c.alumno_id, { p: c.puntaje, c: c.comentario || "" }])));
  }, [ex]);

  if (loading && !ex) return <Cargando />;
  if (error) return <Fallo msg={error} />;
  const alumnos = ex.grupo.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const set = (aid, k, v) => { setOk(""); setVals({ ...vals, [aid]: { p: "", c: "", ...vals[aid], [k]: v } }); };

  const guardar = async () => {
    const filas = [];
    for (const a of alumnos) {
      const v = vals[a.id];
      if (!v || v.p === "" || v.p == null) continue;
      const n = Number(v.p);
      if (Number.isNaN(n) || n < 0 || n > ex.puntos) throw new Error(`${a.nombre}: la calificación va de 0 a ${ex.puntos}`);
      filas.push({ examen_id: ex.id, alumno_id: a.id, puntaje: n, comentario: (v.c || "").trim() || null });
    }
    if (!filas.length) throw new Error("No hay calificaciones para guardar");
    await q(supabase.from("calificaciones_examen").upsert(filas, { onConflict: "examen_id,alumno_id" }));
    setOk(`Guardadas ${filas.length} calificaciones`); reload();
  };

  return (
    <>
      <p className="migas"><Link to={`/profesor/grupo/${ex.grupo.id}`}>← {ex.grupo.nombre}</Link></p>
      <h1>{ex.titulo}</h1>
      <p className="soft">{fecha(ex.fecha)} · de {ex.puntos} puntos</p>
      <section className="card">
        {!alumnos.length ? <Vacio>El grupo no tiene alumnos.</Vacio> : (
          <>
            <table className="stack"><thead><tr><th>Alumno</th><th>Puntaje</th><th>Comentario</th></tr></thead>
              <tbody>{alumnos.map((a) => (
                <tr key={a.id}><td><b>{a.nombre}</b></td>
                  <td><input className="corto" type="number" min={0} max={ex.puntos} step="0.5" aria-label={"Puntaje de " + a.nombre} value={vals[a.id]?.p ?? ""} onChange={(e) => set(a.id, "p", e.target.value)} /></td>
                  <td><input aria-label={"Comentario para " + a.nombre} value={vals[a.id]?.c ?? ""} onChange={(e) => set(a.id, "c", e.target.value)} /></td></tr>
              ))}</tbody></table>
            <Accion onClick={guardar}>Guardar calificaciones</Accion> {ok && <span className="ok">{ok}</span>}
          </>
        )}
      </section>
    </>
  );
}
