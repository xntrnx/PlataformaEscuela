import { useState } from "react";
import { supabase, q } from "../../supabase";
import { Accion, Badge, Vacio, fechaHora } from "../../ui";
import { ListaRecursos, SubirRecurso } from "../../recursos";

const datosDe = (v) => {
  if (!v.titulo.trim()) throw new Error("Ponle un título a la unidad");
  return { titulo: v.titulo.trim(), descripcion: v.descripcion.trim() || null };
};

function Campos({ v, set }) {
  return (
    <div className="form-grid">
      <label className="span2">Título<input value={v.titulo} maxLength={120} onChange={(e) => set({ titulo: e.target.value })} placeholder="Ej. Unidad 1 · Presentarte en una junta" /></label>
      <label className="span2">Objetivos y contenidos (opcional)<textarea rows={3} maxLength={1000} value={v.descripcion} onChange={(e) => set({ descripcion: e.target.value })}
        placeholder="Qué podrá hacer el alumno al terminar y qué temas incluye. El alumno lo ve." /></label>
    </div>
  );
}

// Pestaña Unidades: quien imparte el grupo arma las unidades, les sube material y les asigna tareas
export function Unidades({ g, unidades, hechas, puedeEditar, onCambio, onQuitarRecurso, onAsignarTarea }) {
  const [f, setF] = useState({ titulo: "", descripcion: "" });
  const [panel, setPanel] = useState(null); // { id, modo: "contenido" | "editar" }

  const agregar = async () => {
    const orden = (unidades.at(-1)?.orden || 0) + 1;
    await q(supabase.from("unidades").insert({ grupo_id: g.id, orden, ...datosDe(f) }));
    setF({ titulo: "", descripcion: "" }); onCambio();
  };
  const marcar = async (u) => {
    if (hechas.has(u.id)) await q(supabase.from("unidades_completadas").delete().eq("grupo_id", g.id).eq("unidad_id", u.id));
    else await q(supabase.from("unidades_completadas").insert({ grupo_id: g.id, unidad_id: u.id }));
    onCambio();
  };
  const mover = async (i, d) => {
    const lista = [...unidades];
    [lista[i], lista[i + d]] = [lista[i + d], lista[i]];
    for (const [n, u] of lista.entries()) if (u.orden !== n + 1) await q(supabase.from("unidades").update({ orden: n + 1 }).eq("id", u.id));
    onCambio();
  };
  const quitar = async (u) => {
    if (!window.confirm(`¿Quitar la unidad "${u.titulo}"? Sus materiales y tareas se conservan, ya sin unidad.`)) return;
    await q(supabase.from("unidades").delete().eq("id", u.id)); onCambio();
  };
  const alternar = (id, modo) => setPanel(panel?.id === id && panel.modo === modo ? null : { id, modo });

  return (
    <>
      {puedeEditar && (
        <section className="card">
          <h2>Nueva unidad</h2>
          <Campos v={f} set={(c) => setF({ ...f, ...c })} />
          <Accion onClick={agregar}>Agregar unidad</Accion>
        </section>
      )}
      <section className="card">
        <h2>Unidades del grupo</h2>
        {!puedeEditar && <p className="soft sm">Solo quien imparte este grupo puede agregar o cambiar unidades.</p>}
        {!unidades.length ? <Vacio>Este grupo aún no tiene unidades.</Vacio> : (
          <ul className="lista">{unidades.map((u, i) => {
            const materiales = g.recursos.filter((r) => r.unidad_id === u.id);
            const tareas = g.tareas.filter((t) => t.unidad_id === u.id);
            const modo = panel?.id === u.id ? panel.modo : null;
            return (
              <li key={u.id} className="tarea unidad">
                <div className="tarea-top">
                  <div><b>{i + 1}. {u.titulo}</b>
                    <p className="soft sm">{materiales.length} {materiales.length === 1 ? "material" : "materiales"} · {tareas.length} {tareas.length === 1 ? "tarea" : "tareas"}</p></div>
                  {hechas.has(u.id) && <Badge tono="verde">Terminada</Badge>}
                </div>
                {u.descripcion && <p className="instr">{u.descripcion}</p>}
                <div className="acciones">
                  <button className="btn sm" aria-expanded={modo === "contenido"} onClick={() => alternar(u.id, "contenido")}>{modo === "contenido" ? "Cerrar" : "Material y tareas"}</button>
                  {puedeEditar && <>
                    <Accion className="btn ghost sm" onClick={() => marcar(u)}>{hechas.has(u.id) ? "Marcar pendiente" : "Marcar terminada"}</Accion>
                    <button className="btn ghost sm" aria-expanded={modo === "editar"} onClick={() => alternar(u.id, "editar")}>{modo === "editar" ? "Cancelar" : "Editar"}</button>
                    <Accion className="btn ghost sm" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Subir ${u.titulo}`}>↑</Accion>
                    <Accion className="btn ghost sm" onClick={() => mover(i, 1)} disabled={i === unidades.length - 1} aria-label={`Bajar ${u.titulo}`}>↓</Accion>
                    <Accion className="btn ghost sm" onClick={() => quitar(u)}>Quitar</Accion>
                  </>}
                </div>
                {modo === "editar" && <Editar u={u} onListo={() => { setPanel(null); onCambio(); }} />}
                {modo === "contenido" && (
                  <div className="editar">
                    <h3>Material de la unidad</h3>
                    <ListaRecursos recursos={materiales} tareas={g.tareas} onBorrar={puedeEditar ? onQuitarRecurso : undefined} vacio="Esta unidad aún no tiene material." />
                    {puedeEditar && <SubirRecurso grupoId={g.id} tareas={tareas} unidadId={u.id} onDone={onCambio} />}
                    <h3>Tareas de la unidad</h3>
                    {!tareas.length ? <Vacio>Sin tareas en esta unidad.</Vacio> : (
                      <ul className="simple">{tareas.map((t) => <li key={t.id}><b>{t.titulo}</b> <span className="soft sm">{t.fecha_limite ? `límite ${fechaHora(t.fecha_limite)}` : "sin fecha límite"}</span></li>)}</ul>
                    )}
                    {puedeEditar && <button className="btn ghost sm" onClick={() => onAsignarTarea(u.id)}>Asignar tarea en esta unidad</button>}
                  </div>
                )}
              </li>
            );
          })}</ul>
        )}
      </section>
    </>
  );
}

function Editar({ u, onListo }) {
  const [v, setV] = useState({ titulo: u.titulo, descripcion: u.descripcion || "" });
  const guardar = async () => {
    await q(supabase.from("unidades").update(datosDe(v)).eq("id", u.id));
    onListo();
  };
  return (
    <div className="editar">
      <Campos v={v} set={(c) => setV({ ...v, ...c })} />
      <Accion onClick={guardar}>Guardar unidad</Accion>
    </div>
  );
}
