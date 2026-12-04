import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useLoad, Progress, Tabs, Cargando, Fallo, Vacio, Accion, Badge, fecha, pct, uno } from "../../ui";
import { ListaRecursos, SubirRecurso } from "../../recursos";
import { DiagnosticoResumen } from "../../diagnostico";

const cargar = (id) => q(supabase.from("grupos")
  .select(`id, nombre, tipo, curso:cursos(nombre, unidades(id, orden, titulo)), planes_particulares(id, clases_contratadas, clases_impartidas, diagnostico, estrategia), unidades_completadas(unidad_id, completada),
           grupo_alumnos(alumno:perfiles(id, nombre)),
           tareas(id, titulo, tipo, fecha_limite, puntos, creado, entregas(id, calificacion)),
           examenes(id, titulo, fecha, puntos, calificaciones_examen(alumno_id)),
           recursos(id, categoria, titulo, descripcion, archivo, nombre_archivo, tamano, creado, tarea_id)`)
  .eq("id", id).single());

export default function Grupo() {
  const { id } = useParams();
  const [tab, setTab] = useState(null);
  const { data: g, error, loading, reload } = useLoad(() => cargar(id), [id]);
  if (loading && !g) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const unidades = [...(g.curso?.unidades || [])].sort((a, b) => a.orden - b.orden);
  const hechas = new Set(g.unidades_completadas.map((u) => u.unidad_id));
  const alumnos = g.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const particular = g.tipo === "particular";
  const plan = uno(g.planes_particulares) || null;
  const pestana = tab || (particular ? "plan" : "unidades");

  return (
    <>
      <p className="migas"><Link to="/profesor">← Grupos</Link></p>
      <h1>{g.nombre}</h1>
      <p className="soft">{g.curso?.nombre} · {alumnos.length} alumnos</p>
      {!particular && <Progress value={pct(hechas.size, unidades.length)} label="Avance del grupo" />}
      {particular && plan && <Progress value={pct(plan.clases_impartidas, plan.clases_contratadas)} label="Clases impartidas" />}
      <Tabs active={pestana} onChange={setTab} tabs={particular
        ? [["plan", "Plan 1 a 1"], ["materiales", "Materiales"], ["tareas", "Tareas"], ["examenes", "Exámenes"]]
        : [["unidades", "Unidades"], ["materiales", "Materiales"], ["tareas", "Tareas"], ["examenes", "Exámenes"], ["alumnos", "Alumnos"]]} />
      {pestana === "plan" && plan && <Plan plan={plan} onCambio={reload} />}

      {pestana === "unidades" && <Unidades grupoId={g.id} unidades={unidades} hechas={hechas} onCambio={reload} />}
      {pestana === "materiales" && <Materiales g={g} onCambio={reload} />}
      {pestana === "tareas" && <Tareas g={g} total={alumnos.length} onCambio={reload} />}
      {pestana === "examenes" && <Examenes g={g} total={alumnos.length} onCambio={reload} />}
      {pestana === "alumnos" && (
        <section className="card">{!alumnos.length ? <Vacio>Sin alumnos. La administración los agrega al grupo.</Vacio> :
          <ul className="simple">{alumnos.map((a) => <li key={a.id}>{a.nombre}</li>)}</ul>}</section>
      )}
    </>
  );
}

function Unidades({ grupoId, unidades, hechas, onCambio }) {
  if (!unidades.length) return <section className="card"><Vacio>El curso no tiene unidades. La administración las agrega en Cursos.</Vacio></section>;
  const marcar = async (u) => {
    if (hechas.has(u.id)) await q(supabase.from("unidades_completadas").delete().eq("grupo_id", grupoId).eq("unidad_id", u.id));
    else await q(supabase.from("unidades_completadas").insert({ grupo_id: grupoId, unidad_id: u.id }));
    onCambio();
  };
  return (
    <section className="card">
      <p className="soft sm">Marca cada unidad cuando el grupo la termine. Los alumnos ven su barra de progreso con esto.</p>
      <ul className="checks">{unidades.map((u, i) => (
        <li key={u.id}>
          <label><input type="checkbox" checked={hechas.has(u.id)} onChange={() => marcar(u).catch((e) => alert(e.message))} />
            <span>{i + 1}. {u.titulo}</span></label>
        </li>
      ))}</ul>
    </section>
  );
}

function Tareas({ g, total, onCambio }) {
  const [f, setF] = useState({ titulo: "", instrucciones: "", tipo: "audio", fecha_limite: "", puntos: 10 });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const crear = async () => {
    if (!f.titulo.trim()) throw new Error("Ponle un título a la tarea");
    await q(supabase.from("tareas").insert({
      grupo_id: g.id, titulo: f.titulo.trim(), instrucciones: f.instrucciones.trim() || null, tipo: f.tipo,
      fecha_limite: f.fecha_limite ? new Date(f.fecha_limite + "T23:59:00").toISOString() : null, puntos: +f.puntos || 10,
    }));
    setF({ titulo: "", instrucciones: "", tipo: f.tipo, fecha_limite: "", puntos: f.puntos });
    onCambio();
  };
  const tareas = [...g.tareas].sort((a, b) => (b.creado || "").localeCompare(a.creado || ""));
  return (
    <>
      <section className="card">
        <h2>Asignar tarea</h2>
        <div className="form-grid">
          <label className="span2">Título<input value={f.titulo} onChange={set("titulo")} placeholder="Ej. Graba tu presentación personal" /></label>
          <label className="span2">Instrucciones<textarea rows={3} value={f.instrucciones} onChange={set("instrucciones")} /></label>
          <label>Qué entregan<select value={f.tipo} onChange={set("tipo")}><option value="audio">Audio (Bookaroo u otro)</option><option value="pdf">PDF</option><option value="cualquiera">PDF o audio</option></select></label>
          <label>Fecha límite<input type="date" value={f.fecha_limite} onChange={set("fecha_limite")} /></label>
          <label>Puntos<input type="number" min={1} max={1000} value={f.puntos} onChange={set("puntos")} /></label>
        </div>
        <Accion onClick={crear}>Asignar al grupo</Accion>
      </section>
      <section className="card">
        <h2>Tareas del grupo</h2>
        {!tareas.length ? <Vacio>Aún no hay tareas.</Vacio> : (
          <table className="stack"><thead><tr><th>Tarea</th><th>Entrega</th><th className="n">Entregaron</th><th>Por calificar</th><th></th></tr></thead>
            <tbody>{tareas.map((t) => {
              const pend = t.entregas.filter((e) => e.calificacion == null).length;
              return (
                <tr key={t.id}><td><b>{t.titulo}</b></td><td>{fecha(t.fecha_limite)}</td><td className="n">{t.entregas.length} / {total}</td>
                  <td>{pend ? <Badge tono="ambar">{pend}</Badge> : <Badge tono="verde">0</Badge>}</td>
                  <td><Link className="btn sm" to={`/profesor/tarea/${t.id}`}>Calificar</Link></td></tr>
              );
            })}</tbody></table>
        )}
      </section>
    </>
  );
}

function Examenes({ g, total, onCambio }) {
  const [f, setF] = useState({ titulo: "", fecha: "", puntos: 100 });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const crear = async () => {
    if (!f.titulo.trim()) throw new Error("Ponle un título al examen");
    await q(supabase.from("examenes").insert({ grupo_id: g.id, titulo: f.titulo.trim(), fecha: f.fecha || null, puntos: +f.puntos || 100 }));
    setF({ titulo: "", fecha: "", puntos: f.puntos });
    onCambio();
  };
  const ex = [...g.examenes].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
  return (
    <>
      <section className="card">
        <h2>Nuevo examen</h2>
        <div className="form-grid">
          <label className="span2">Título<input value={f.titulo} onChange={set("titulo")} placeholder="Ej. Examen parcial unidades 1–3" /></label>
          <label>Fecha<input type="date" value={f.fecha} onChange={set("fecha")} /></label>
          <label>Puntos<input type="number" min={1} max={1000} value={f.puntos} onChange={set("puntos")} /></label>
        </div>
        <Accion onClick={crear}>Crear examen</Accion>
      </section>
      <section className="card">
        <h2>Exámenes del grupo</h2>
        {!ex.length ? <Vacio>Aún no hay exámenes.</Vacio> : (
          <table className="stack"><thead><tr><th>Examen</th><th>Fecha</th><th className="n">Calificados</th><th></th></tr></thead>
            <tbody>{ex.map((e) => (
              <tr key={e.id}><td><b>{e.titulo}</b></td><td>{fecha(e.fecha)}</td><td className="n">{e.calificaciones_examen.length} / {total}</td>
                <td><Link className="btn sm" to={`/profesor/examen/${e.id}`}>Calificar</Link></td></tr>
            ))}</tbody></table>
        )}
      </section>
    </>
  );
}

function Materiales({ g, onCambio }) {
  const quitar = async (r) => {
    if (!window.confirm(`¿Quitar "${r.titulo}"? Los alumnos ya no lo podrán descargar.`)) return;
    await q(supabase.from("recursos").delete().eq("id", r.id));
    await supabase.storage.from("recursos").remove([r.archivo]);
    onCambio();
  };
  return (
    <>
      <section className="card">
        <h2>Subir material</h2>
        <p className="soft sm">Libros, hojas de trabajo y otros PDF. Solo los alumnos de este grupo los pueden ver y descargar.</p>
        <SubirRecurso grupoId={g.id} tareas={g.tareas} onDone={onCambio} />
      </section>
      <section className="card">
        <h2>Materiales del grupo ({g.recursos.length})</h2>
        <ListaRecursos recursos={g.recursos} tareas={g.tareas} onBorrar={quitar} vacio="Todavía no has subido materiales a este grupo." />
      </section>
    </>
  );
}

function Plan({ plan, onCambio }) {
  const [estrategia, setEstrategia] = useState(plan.estrategia || "");
  const [ok, setOk] = useState("");
  const guardar = async () => {
    await q(supabase.from("planes_particulares").update({ estrategia: estrategia.trim() || null, actualizado: new Date().toISOString() }).eq("id", plan.id));
    setOk("Guardado. El alumno ya lo ve en su plataforma."); onCambio();
  };
  const clase = async (d) => {
    const n = Math.max(0, Math.min(plan.clases_contratadas, plan.clases_impartidas + d));
    await q(supabase.from("planes_particulares").update({ clases_impartidas: n, actualizado: new Date().toISOString() }).eq("id", plan.id));
    onCambio();
  };
  const restantes = plan.clases_contratadas - plan.clases_impartidas;
  return (
    <>
      <section className="card">
        <h2>Clases</h2>
        <div className="plan-clases">
          <span><b>{plan.clases_impartidas}</b> de {plan.clases_contratadas} impartidas · quedan {restantes}</span>
          <Accion className="btn sm ok" onClick={() => clase(1)} disabled={restantes <= 0}>Registrar clase impartida</Accion>
          <Accion className="btn ghost sm" onClick={() => clase(-1)} disabled={plan.clases_impartidas <= 0}>Deshacer</Accion>
        </div>
      </section>
      <section className="card">
        <h2>Diagnóstico del alumno</h2>
        <DiagnosticoResumen d={plan.diagnostico} />
      </section>
      <section className="card">
        <h2>Estrategia pedagógica</h2>
        <p className="soft sm">Con base en el diagnóstico: objetivo medible, prioridades, plan por semanas y cómo se va a evaluar el avance. El alumno la ve en su plataforma.</p>
        <textarea rows={10} value={estrategia} onChange={(e) => { setEstrategia(e.target.value); setOk(""); }} maxLength={6000}
          placeholder={"Objetivo: …\nPrioridades: …\nSemanas 1–2: …\nSemanas 3–4: …\nEvaluación: …"} />
        <div style={{ marginTop: 12 }}><Accion onClick={guardar}>Guardar estrategia</Accion> {ok && <span className="ok">{ok}</span>}</div>
      </section>
    </>
  );
}
