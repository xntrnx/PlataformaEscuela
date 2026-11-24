import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase, q, urlArchivo } from "../../supabase";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fecha, fechaHora } from "../../ui";

export default function Entregas() {
  const { id } = useParams();
  const { data: t, error, loading, reload } = useLoad(() => q(supabase.from("tareas")
    .select("id, titulo, instrucciones, tipo, fecha_limite, puntos, grupo:grupos(id, nombre, grupo_alumnos(alumno:perfiles(id, nombre))), entregas(id, alumno_id, archivo, nombre_archivo, enviado, calificacion, comentario)")
    .eq("id", id).single()), [id]);
  if (loading && !t) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const alumnos = t.grupo.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const porAlumno = Object.fromEntries(t.entregas.map((e) => [e.alumno_id, e]));
  const entregaron = alumnos.filter((a) => porAlumno[a.id]);
  const faltan = alumnos.filter((a) => !porAlumno[a.id]);

  return (
    <>
      <p className="migas"><Link to={`/profesor/grupo/${t.grupo.id}`}>← {t.grupo.nombre}</Link></p>
      <h1>{t.titulo}</h1>
      <p className="soft">Entrega: {fecha(t.fecha_limite)} · {t.puntos} puntos · {entregaron.length} de {alumnos.length} entregaron</p>
      {t.instrucciones && <p className="instr">{t.instrucciones}</p>}

      {!entregaron.length ? <section className="card"><Vacio>Nadie ha entregado todavía.</Vacio></section> :
        entregaron.map((a) => <Calificar key={a.id} alumno={a} e={porAlumno[a.id]} puntos={t.puntos} onCambio={reload} />)}

      {faltan.length > 0 && (
        <section className="card"><h2>Sin entregar</h2><ul className="simple">{faltan.map((a) => <li key={a.id}>{a.nombre}</li>)}</ul></section>
      )}
    </>
  );
}

function Calificar({ alumno, e, puntos, onCambio }) {
  const [cal, setCal] = useState(e.calificacion ?? "");
  const [com, setCom] = useState(e.comentario ?? "");
  const [url, setUrl] = useState("");
  const [ok, setOk] = useState("");
  const esAudio = !/\.pdf$/i.test(e.nombre_archivo);

  const guardar = async () => {
    const n = Number(cal);
    if (cal === "" || Number.isNaN(n) || n < 0 || n > puntos) throw new Error(`La calificación va de 0 a ${puntos}`);
    await q(supabase.from("entregas").update({ calificacion: n, comentario: com.trim() || null }).eq("id", e.id));
    setOk("Guardado"); onCambio();
  };
  const abrir = async () => {
    const u = await urlArchivo(e.archivo);
    if (esAudio) setUrl(u);
    else { const w = window.open(u, "_blank"); if (!w) setUrl(u); }
  };

  return (
    <section className="card entrega">
      <div className="tarea-top">
        <div><b>{alumno.nombre}</b><p className="soft sm">Enviado {fechaHora(e.enviado)} · {e.nombre_archivo}</p></div>
        {e.calificacion != null ? <Badge tono="verde">{e.calificacion} / {puntos}</Badge> : <Badge tono="ambar">Por calificar</Badge>}
      </div>
      {!url ? <Accion className="btn ghost sm" onClick={abrir}>{esAudio ? "Escuchar audio" : "Abrir PDF"}</Accion>
        : esAudio ? <audio controls src={url} className="audio" /> : <a href={url} target="_blank" rel="noopener noreferrer">Abrir PDF</a>}
      <div className="form-grid">
        <label>Calificación (de {puntos})<input type="number" min={0} max={puntos} step="0.5" value={cal} onChange={(x) => { setCal(x.target.value); setOk(""); }} /></label>
        <label className="span2">Comentario para el alumno<textarea rows={2} value={com} onChange={(x) => { setCom(x.target.value); setOk(""); }} /></label>
      </div>
      <Accion onClick={guardar}>Guardar calificación</Accion> {ok && <span className="ok">{ok}</span>}
    </section>
  );
}
