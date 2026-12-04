import { useState } from "react";
import { supabase, q, urlArchivo } from "./supabase";
import { Accion, Badge, Vacio, fechaHora } from "./ui";
import { entregaTarde } from "./tiempo";

// Calificación manual de las entregas de una tarea. Se usa dentro de la pestaña Tareas del grupo,
// en el mismo lugar donde el profesor asigna la tarea y define su plazo.
export function PanelEntregas({ tarea, alumnos, onCambio }) {
  const [soloPendientes, setSoloPendientes] = useState(false);
  const porAlumno = Object.fromEntries(tarea.entregas.map((e) => [e.alumno_id, e]));
  const entregaron = alumnos.filter((a) => porAlumno[a.id])
    .sort((a, b) => Number(porAlumno[a.id].calificacion != null) - Number(porAlumno[b.id].calificacion != null) || a.nombre.localeCompare(b.nombre));
  const faltan = alumnos.filter((a) => !porAlumno[a.id]);
  const pendientes = entregaron.filter((a) => porAlumno[a.id].calificacion == null).length;
  const visibles = soloPendientes ? entregaron.filter((a) => porAlumno[a.id].calificacion == null) : entregaron;

  return (
    <div className="panel-entregas">
      {tarea.instrucciones && <p className="instr">{tarea.instrucciones}</p>}
      <div className="fila-titulo">
        <p className="soft sm" style={{ margin: 0 }}>{entregaron.length} de {alumnos.length} entregaron · {pendientes} por calificar</p>
        {entregaron.length > 0 && (
          <label className="check-inline"><input type="checkbox" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} /> Solo por calificar</label>
        )}
      </div>
      {!entregaron.length ? <Vacio>Nadie ha entregado todavía.</Vacio>
        : !visibles.length ? <Vacio>Todo está calificado.</Vacio>
        : visibles.map((a) => <Calificar key={a.id} alumno={a} tarea={tarea} e={porAlumno[a.id]} onCambio={onCambio} />)}
      {faltan.length > 0 && (
        <>
          <h3>Sin entregar ({faltan.length})</h3>
          <ul className="simple">{faltan.map((a) => <li key={a.id}>{a.nombre}</li>)}</ul>
        </>
      )}
    </div>
  );
}

function Calificar({ alumno, tarea, e, onCambio }) {
  const puntos = tarea.puntos;
  const [cal, setCal] = useState(e.calificacion ?? "");
  const [com, setCom] = useState(e.comentario ?? "");
  const [url, setUrl] = useState("");
  const [ok, setOk] = useState("");
  const esAudio = !/\.pdf$/i.test(e.nombre_archivo);
  const tarde = entregaTarde(tarea, e);

  const guardar = async () => {
    const n = Number(cal);
    if (cal === "" || Number.isNaN(n) || n < 0 || n > puntos) throw new Error(`La calificación va de 0 a ${puntos}`);
    await q(supabase.from("entregas").update({ calificacion: n, comentario: com.trim() || null }).eq("id", e.id));
    setOk("Guardado");
    onCambio();
  };
  const abrir = async () => {
    const u = await urlArchivo(e.archivo);
    if (esAudio) setUrl(u);
    else { const w = window.open(u, "_blank"); if (!w) setUrl(u); }
  };

  return (
    <section className="entrega-fila">
      <div className="tarea-top">
        <div>
          <b>{alumno.nombre}</b>
          <p className="soft sm">Enviado {fechaHora(e.enviado)} · {e.nombre_archivo}</p>
        </div>
        <span className="acciones">
          {tarde && <Badge tono="ambar">Con retraso</Badge>}
          {e.calificacion != null ? <Badge tono="verde">{e.calificacion} / {puntos}</Badge> : <Badge tono="ambar">Por calificar</Badge>}
        </span>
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
