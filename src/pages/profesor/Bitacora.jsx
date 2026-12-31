import { useState } from "react";
import { supabase, q } from "../../supabase";
import { Accion, Badge, Vacio, fecha } from "../../ui";
import { aFecha } from "../../tiempo";

const vacia = () => ({ fecha: aFecha(new Date().toISOString()), unidad_id: "", objetivo: "", actividades: "", observaciones: "" });

const datosDe = (v) => {
  if (!v.fecha) throw new Error("Pon la fecha de la clase");
  if (!v.objetivo.trim()) throw new Error("Escribe el objetivo de la clase");
  return {
    fecha: v.fecha, unidad_id: v.unidad_id || null, objetivo: v.objetivo.trim(),
    actividades: v.actividades.trim() || null, observaciones: v.observaciones.trim() || null,
  };
};

function Campos({ v, set, unidades }) {
  return (
    <div className="form-grid">
      <label>Fecha de la clase<input type="date" value={v.fecha} onChange={(e) => set({ fecha: e.target.value })} /></label>
      <label>Unidad (opcional)<select value={v.unidad_id} onChange={(e) => set({ unidad_id: e.target.value })}>
        <option value="">Sin unidad</option>{unidades.map((u, i) => <option key={u.id} value={u.id}>{i + 1}. {u.titulo}</option>)}</select></label>
      <label className="span2">Objetivo de la clase<input value={v.objetivo} maxLength={300} onChange={(e) => set({ objetivo: e.target.value })} placeholder="Ej. Que pueda presentar su puesto en dos minutos" /></label>
      <label className="span2">Actividades y materiales<textarea rows={5} maxLength={4000} value={v.actividades} onChange={(e) => set({ actividades: e.target.value })}
        placeholder={"Inicio (10 min): …\nPráctica (30 min): …\nCierre (10 min): …"} /></label>
      <label className="span2">Observaciones (opcional)<textarea rows={3} maxLength={2000} value={v.observaciones} onChange={(e) => set({ observaciones: e.target.value })} placeholder="Cómo salió y qué conviene repasar" /></label>
    </div>
  );
}

// Bitácora de planeación: la escribe quien imparte el grupo; la administración solo la lee y los alumnos no la ven
export function Bitacora({ g, unidades, puedeEditar, onCambio }) {
  const [f, setF] = useState(vacia);
  const [editando, setEditando] = useState(null);
  const [ok, setOk] = useState("");
  const lista = [...g.planeaciones].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado));
  const nombreUnidad = Object.fromEntries(unidades.map((u, i) => [u.id, `${i + 1}. ${u.titulo}`]));

  const crear = async () => {
    setOk("");
    await q(supabase.from("planeaciones").insert({ grupo_id: g.id, ...datosDe(f) }));
    setF(vacia()); setOk("Planeación guardada."); onCambio();
  };
  const quitar = async (p) => {
    if (!window.confirm(`¿Quitar la planeación del ${fecha(p.fecha)}?`)) return;
    await q(supabase.from("planeaciones").delete().eq("id", p.id)); onCambio();
  };

  return (
    <>
      {puedeEditar && (
        <section className="card">
          <h2>Planear una clase</h2>
          <Campos v={f} set={(c) => { setF({ ...f, ...c }); setOk(""); }} unidades={unidades} />
          <Accion onClick={crear}>Guardar en la bitácora</Accion> {ok && <span className="ok">{ok}</span>}
        </section>
      )}
      <section className="card">
        <h2>Bitácora de planeación</h2>
        <p className="soft sm">Los alumnos no ven esta bitácora.{!puedeEditar && " Solo quien imparte este grupo puede escribir en ella."}</p>
        {!lista.length ? <Vacio>Aún no hay planeaciones.</Vacio> : (
          <ul className="lista">{lista.map((p) => (
            <li key={p.id} className="tarea">
              <div className="tarea-top">
                <div><b>{fecha(p.fecha)}</b> {p.unidad_id && nombreUnidad[p.unidad_id] && <Badge tono="azul">{nombreUnidad[p.unidad_id]}</Badge>}
                  <p>{p.objetivo}</p></div>
              </div>
              {p.actividades && <p className="instr">{p.actividades}</p>}
              {p.observaciones && <p className="soft sm"><b>Observaciones:</b> {p.observaciones}</p>}
              {puedeEditar && (
                <div className="acciones">
                  <button className="btn ghost sm" aria-expanded={editando === p.id} onClick={() => setEditando(editando === p.id ? null : p.id)}>{editando === p.id ? "Cancelar" : "Editar"}</button>
                  <Accion className="btn ghost sm" onClick={() => quitar(p)}>Quitar</Accion>
                </div>
              )}
              {editando === p.id && <Editar p={p} unidades={unidades} onListo={() => { setEditando(null); onCambio(); }} />}
            </li>
          ))}</ul>
        )}
      </section>
    </>
  );
}

function Editar({ p, unidades, onListo }) {
  const [v, setV] = useState({ fecha: p.fecha, unidad_id: p.unidad_id || "", objetivo: p.objetivo, actividades: p.actividades || "", observaciones: p.observaciones || "" });
  const guardar = async () => {
    await q(supabase.from("planeaciones").update({ ...datosDe(v), actualizado: new Date().toISOString() }).eq("id", p.id));
    onListo();
  };
  return (
    <div className="editar">
      <Campos v={v} set={(c) => setV({ ...v, ...c })} unidades={unidades} />
      <Accion onClick={guardar}>Guardar cambios</Accion>
    </div>
  );
}
