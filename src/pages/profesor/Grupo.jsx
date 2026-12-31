import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Progress, Tabs, Cargando, Fallo, Vacio, Accion, Badge, fecha, fechaHora, pct, uno } from "../../ui";
import { ListaRecursos, SubirRecurso } from "../../recursos";
import { DiagnosticoResumen } from "../../diagnostico";
import { ClasesEnLinea } from "../../clases";
import { Tareas } from "./Tareas";
import { Unidades } from "./Unidades";
import { Bitacora } from "./Bitacora";
import { unir } from "../../tiempo";

const cargar = (id) => q(supabase.from("grupos")
  .select(`id, nombre, tipo, profesor_id, clases_por_semana, curso:cursos(nombre), unidades!unidades_grupo_id_fkey(id, orden, titulo, descripcion), planeaciones(id, fecha, unidad_id, objetivo, actividades, observaciones, creado), planes_particulares(id, clases_contratadas, clases_impartidas, diagnostico, estrategia), unidades_completadas(unidad_id, completada),
           grupo_alumnos(alumno:perfiles(id, nombre)),
           clases_online(id, inicia, duracion_min, tema, enlace, notas, estado),
           tareas(id, unidad_id, titulo, instrucciones, tipo, abre, fecha_limite, permitir_tarde, puntos, creado, entregas(id, alumno_id, archivo, nombre_archivo, enviado, calificacion, comentario, calificado)),
           examenes(id, titulo, fecha, puntos, automatico, publicado, cierra, calificaciones_examen(alumno_id), examen_preguntas(id)),
           recursos(id, unidad_id, categoria, titulo, descripcion, archivo, nombre_archivo, tamano, creado, tarea_id)`)
  .eq("id", id).single());

export default function Grupo() {
  const { id } = useParams();
  const [tab, setTab] = useState(null);
  const [unidadTarea, setUnidadTarea] = useState("");
  const { perfil } = useAuth();
  const { data: g, error, loading, reload } = useLoad(() => cargar(id), [id]);
  if (loading && !g) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const unidades = [...(g.unidades || [])].sort((a, b) => a.orden - b.orden);
  const hechas = new Set(g.unidades_completadas.map((u) => u.unidad_id));
  const alumnos = g.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const particular = g.tipo === "particular";
  const plan = uno(g.planes_particulares) || null;
  const pestana = tab || (particular && plan ? "plan" : "unidades");
  const puedeEditar = g.profesor_id === perfil.id; // unidades y bitácora son de quien imparte el grupo
  const asignarEn = (unidadId) => { setUnidadTarea(unidadId); setTab("tareas"); };
  const quitarRecurso = async (r) => {
    if (!window.confirm(`¿Quitar "${r.titulo}"? Los alumnos ya no lo podrán descargar.`)) return;
    await q(supabase.from("recursos").delete().eq("id", r.id));
    await supabase.storage.from("recursos").remove([r.archivo]);
    reload();
  };
  const porCalificar = g.tareas.reduce((s, t) => s + t.entregas.filter((e) => e.calificacion == null).length, 0);

  return (
    <>
      <p className="migas"><Link to="/profesor">← Grupos</Link></p>
      <h1>{g.nombre}</h1>
      <p className="soft">{g.curso?.nombre} · {particular ? alumnos[0]?.nombre ?? "sin alumno" : `${alumnos.length} ${alumnos.length === 1 ? "alumno" : "alumnos"}`}</p>
      {!particular && <Progress value={pct(hechas.size, unidades.length)} label="Avance del grupo" />}
      {particular && plan && <Progress value={pct(plan.clases_impartidas, plan.clases_contratadas)} label="Clases impartidas" />}
      <Tabs active={pestana} onChange={(t) => { setUnidadTarea(""); setTab(t); }} tabs={[
        ...(particular ? [["plan", "Plan 1 a 1"]] : []),
        ["unidades", "Unidades"],
        ["bitacora", "Bitácora"],
        ["clases", "Clases en línea"],
        ["materiales", "Materiales"],
        ["tareas", porCalificar ? `Tareas (${porCalificar} por calificar)` : "Tareas"],
        ["examenes", "Exámenes"],
        ...(particular ? [] : [["alumnos", "Alumnos"]]),
      ]} />
      {pestana === "plan" && plan && <Plan plan={plan} onCambio={reload} />}
      {pestana === "unidades" && <Unidades g={g} unidades={unidades} hechas={hechas} puedeEditar={puedeEditar} onCambio={reload} onQuitarRecurso={quitarRecurso} onAsignarTarea={asignarEn} />}
      {pestana === "bitacora" && <Bitacora g={g} unidades={unidades} puedeEditar={puedeEditar} onCambio={reload} />}
      {pestana === "clases" && <ClasesEnLinea g={g} onCambio={reload} />}
      {pestana === "materiales" && <Materiales g={g} unidades={unidades} onQuitar={quitarRecurso} onCambio={reload} />}
      {pestana === "tareas" && <Tareas g={g} alumnos={alumnos} unidades={unidades} unidadInicial={unidadTarea} onCambio={reload} />}
      {pestana === "examenes" && <Examenes g={g} total={alumnos.length} onCambio={reload} />}
      {pestana === "alumnos" && (
        <section className="card">{!alumnos.length ? <Vacio>Sin alumnos. La administración los agrega al grupo.</Vacio> :
          <ul className="simple">{alumnos.map((a) => <li key={a.id}>{a.nombre}</li>)}</ul>}</section>
      )}
    </>
  );
}

function Examenes({ g, total, onCambio }) {
  const navigate = useNavigate();
  const [f, setF] = useState({ titulo: "", fecha: "", puntos: 100, modo: "automatico", cierraF: "", cierraH: "23:59" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const crear = async () => {
    if (!f.titulo.trim()) throw new Error("Ponle un título al examen");
    const automatico = f.modo === "automatico";
    const cierra = automatico && f.cierraF ? unir(f.cierraF, f.cierraH || "23:59") : null;
    const [ex] = await q(supabase.from("examenes").insert({
      grupo_id: g.id, titulo: f.titulo.trim(), fecha: f.fecha || null, puntos: +f.puntos || 100, automatico, cierra,
    }).select("id"));
    setF({ ...f, titulo: "", fecha: "", cierraF: "" });
    if (automatico) navigate(`/profesor/examen/${ex.id}`); // directo a capturar las preguntas
    else onCambio();
  };
  const ex = [...g.examenes].sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
  return (
    <>
      <section className="card">
        <h2>Nuevo examen</h2>
        <div className="form-grid">
          <label className="span2">Título<input value={f.titulo} onChange={set("titulo")} placeholder="Ej. Examen parcial unidades 1–3" /></label>
          <label className="span2">Cómo se califica
            <select value={f.modo} onChange={set("modo")}>
              <option value="automatico">Automático: preguntas de opción múltiple (el sistema califica solo)</option>
              <option value="manual">Manual: yo capturo el puntaje de cada alumno</option>
            </select></label>
          <label>Fecha<input type="date" value={f.fecha} onChange={set("fecha")} /></label>
          <label>Puntos<input type="number" min={1} max={1000} value={f.puntos} onChange={set("puntos")} /></label>
          {f.modo === "automatico" && <>
            <label>Se puede presentar hasta (opcional)<input type="date" value={f.cierraF} onChange={set("cierraF")} /></label>
            <label>Hora de cierre<input type="time" value={f.cierraH} onChange={set("cierraH")} disabled={!f.cierraF} /></label>
          </>}
        </div>
        <Accion onClick={crear}>{f.modo === "automatico" ? "Crear y agregar preguntas" : "Crear examen"}</Accion>
      </section>
      <section className="card">
        <h2>Exámenes del grupo</h2>
        {!ex.length ? <Vacio>Aún no hay exámenes.</Vacio> : (
          <table className="stack"><thead><tr><th>Examen</th><th>Tipo</th><th>Fecha</th><th className="n">Calificados</th><th></th></tr></thead>
            <tbody>{ex.map((e) => (
              <tr key={e.id}>
                <td data-l="Examen"><b>{e.titulo}</b>{e.automatico && e.cierra && <p className="soft sm" style={{ margin: 0 }}>Cierra {fechaHora(e.cierra)}</p>}</td>
                <td data-l="Tipo">{e.automatico
                  ? <><Badge tono="azul">Automático</Badge> {e.publicado ? <Badge tono="verde">Publicado</Badge> : <Badge tono="gris">Borrador</Badge>} <span className="soft sm">{e.examen_preguntas.length} preguntas</span></>
                  : <Badge tono="gris">Manual</Badge>}</td>
                <td data-l="Fecha">{fecha(e.fecha)}</td>
                <td data-l="Calificados" className="n">{e.calificaciones_examen.length} / {total}</td>
                <td><Link className="btn sm" to={`/profesor/examen/${e.id}`}>{e.automatico ? "Abrir" : "Calificar"}</Link></td></tr>
            ))}</tbody></table>
        )}
      </section>
    </>
  );
}

function Materiales({ g, unidades, onQuitar, onCambio }) {
  return (
    <>
      <section className="card">
        <h2>Subir material</h2>
        <p className="soft sm">Libros, hojas de trabajo y otros PDF. Solo los alumnos de este grupo los pueden ver y descargar.</p>
        <SubirRecurso grupoId={g.id} tareas={g.tareas} unidades={unidades} onDone={onCambio} />
      </section>
      <section className="card">
        <h2>Materiales del grupo ({g.recursos.length})</h2>
        <ListaRecursos recursos={g.recursos} tareas={g.tareas} unidades={unidades} onBorrar={onQuitar} vacio="Todavía no has subido materiales a este grupo." />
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
