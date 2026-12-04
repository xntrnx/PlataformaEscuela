import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fecha } from "../../ui";

async function cargar(escuela) {
  const [grupos, cursos, gente] = await Promise.all([
    q(supabase.from("grupos").select("id, nombre, curso_id, profesor_id, inicio, activo, precio, cupo, inscripcion_abierta, tipo, horario, modalidad, clases_por_semana, grupo_alumnos(alumno_id)").eq("escuela", escuela).order("activo", { ascending: false }).order("nombre")),
    q(supabase.from("cursos").select("id, nombre").eq("escuela", escuela).order("nombre")),
    q(supabase.from("perfiles").select("id, nombre, rol, activo").eq("escuela", escuela).order("nombre")),
  ]);
  return { grupos, cursos, profes: gente.filter((p) => p.rol !== "alumno" && p.activo), alumnos: gente.filter((p) => p.rol === "alumno") };
}

export default function Grupos() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.escuela), [perfil.escuela]);
  const [f, setF] = useState({ nombre: "", curso_id: "", profesor_id: "", inicio: "", horario: "", modalidad: "en_linea" });
  const [abierto, setAbierto] = useState(null);

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const crear = async () => {
    if (!f.nombre.trim()) throw new Error("Falta el nombre del grupo");
    if (!f.curso_id) throw new Error("Elige un curso");
    await q(supabase.from("grupos").insert({ escuela: perfil.escuela, nombre: f.nombre.trim(), curso_id: f.curso_id, profesor_id: f.profesor_id || null, inicio: f.inicio || null, horario: f.horario.trim() || null, modalidad: f.modalidad }));
    setF({ nombre: "", curso_id: f.curso_id, profesor_id: "", inicio: "", horario: "", modalidad: f.modalidad }); reload();
  };
  const curso = Object.fromEntries(data.cursos.map((c) => [c.id, c.nombre]));
  const profe = Object.fromEntries(data.profes.map((p) => [p.id, p.nombre]));

  return (
    <>
      <section className="card">
        <h2>Nuevo grupo</h2>
        {!data.cursos.length ? <Vacio>Primero crea un curso en la pestaña Cursos.</Vacio> : <>
          <div className="form-grid">
            <label className="span2">Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Ej. A2 sábados enero" /></label>
            <label>Curso<select value={f.curso_id} onChange={(e) => setF({ ...f, curso_id: e.target.value })}><option value="">Elige…</option>{data.cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
            <label>Profesor<select value={f.profesor_id} onChange={(e) => setF({ ...f, profesor_id: e.target.value })}><option value="">Sin asignar</option>{data.profes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
            <label>Inicio<input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></label>
            <label>Horario<input value={f.horario} onChange={(e) => setF({ ...f, horario: e.target.value })} placeholder="Ej. Sábados 10:00–12:00" /></label>
            <label>Modalidad<select value={f.modalidad} onChange={(e) => setF({ ...f, modalidad: e.target.value })}><option value="en_linea">En línea</option><option value="presencial">Presencial</option><option value="mixta">Mixta</option></select></label>
          </div>
          <Accion onClick={crear}>Crear grupo</Accion>
        </>}
      </section>

      <section className="card">
        <h2>Grupos</h2>
        {!data.grupos.length ? <Vacio>Aún no hay grupos.</Vacio> : (
          <ul className="lista">{data.grupos.map((g) => (
            <li key={g.id} className="grupo-admin">
              <div className="tarea-top">
                <div><b>{g.nombre}</b> {g.tipo === "particular" && <Badge tono="azul">1 a 1</Badge>} {!g.activo && <Badge tono="gris">Inactivo</Badge>}
                  <p className="soft sm">{curso[g.curso_id]} · {profe[g.profesor_id] || "sin profesor"} · {g.grupo_alumnos.length}{g.cupo ? `/${g.cupo}` : ""} alumnos · inicio {fecha(g.inicio)}{g.inscripcion_abierta ? " · inscripción abierta" : ""}</p></div>
                <div className="acciones">
                  <Link className="btn ghost sm" to={`/profesor/grupo/${g.id}`}>Abrir</Link>
                  <button className="btn ghost sm" onClick={() => setAbierto(abierto === g.id ? null : g.id)}>{abierto === g.id ? "Cerrar" : "Editar"}</button>
                </div>
              </div>
              {abierto === g.id && <EditarGrupo g={g} datos={data} onCambio={reload} />}
            </li>
          ))}</ul>
        )}
      </section>
    </>
  );
}

function EditarGrupo({ g, datos, onCambio }) {
  const [buscar, setBuscar] = useState("");
  const dentro = new Set(g.grupo_alumnos.map((x) => x.alumno_id));
  const upd = async (c) => { await q(supabase.from("grupos").update(c).eq("id", g.id)); onCambio(); };
  const alternar = async (a) => {
    if (dentro.has(a.id)) await q(supabase.from("grupo_alumnos").delete().eq("grupo_id", g.id).eq("alumno_id", a.id));
    else await q(supabase.from("grupo_alumnos").insert({ grupo_id: g.id, alumno_id: a.id }));
    onCambio();
  };
  const lista = datos.alumnos.filter((a) => !buscar || a.nombre.toLowerCase().includes(buscar.toLowerCase()))
    .sort((a, b) => Number(dentro.has(b.id)) - Number(dentro.has(a.id)) || a.nombre.localeCompare(b.nombre));
  return (
    <div className="editar">
      <div className="form-grid">
        <label>Profesor<select value={g.profesor_id || ""} onChange={(e) => upd({ profesor_id: e.target.value || null }).catch((x) => alert(x.message))}>
          <option value="">Sin asignar</option>{datos.profes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
        <label>Estado<select value={g.activo ? "1" : "0"} onChange={(e) => upd({ activo: e.target.value === "1" }).catch((x) => alert(x.message))}>
          <option value="1">Activo</option><option value="0">Inactivo</option></select></label>
      </div>
      {g.tipo === "grupal" && <>
      <h3>Clases en línea</h3>
      <div className="form-grid">
        <label>Clases en línea por semana (meta del profesor)<input type="number" min={1} max={7} defaultValue={g.clases_por_semana ?? 3} onBlur={(e) => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 7 && v !== g.clases_por_semana) upd({ clases_por_semana: v }).catch((x) => alert(x.message)); }} /></label>
      </div>
      <h3>Horario e inscripción en línea</h3>
      <div className="form-grid">
        <label>Horario<input defaultValue={g.horario ?? ""} placeholder="Ej. Sábados 10:00–12:00" onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== g.horario) upd({ horario: v }).catch((x) => alert(x.message)); }} /></label>
        <label>Modalidad<select value={g.modalidad || ""} onChange={(e) => upd({ modalidad: e.target.value || null }).catch((x) => alert(x.message))}>
          <option value="">Sin definir</option><option value="en_linea">En línea</option><option value="presencial">Presencial</option><option value="mixta">Mixta</option></select></label>
        <label>Precio por módulo-mes (MXN)<input type="number" min={0} step="0.01" defaultValue={g.precio ?? ""} onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== g.precio) upd({ precio: v }).catch((x) => alert(x.message)); }} /></label>
        <label>Cupo (vacío = sin límite)<input type="number" min={1} defaultValue={g.cupo ?? ""} onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== g.cupo) upd({ cupo: v }).catch((x) => alert(x.message)); }} /></label>
        <label className="span2">Mostrar en la página de inscripción<select value={g.inscripcion_abierta ? "1" : "0"} onChange={(e) => {
          if (e.target.value === "1" && g.precio == null) { alert("Primero ponle precio al grupo."); return; }
          upd({ inscripcion_abierta: e.target.value === "1" }).catch((x) => alert(x.message));
        }}><option value="0">No, inscripción cerrada</option><option value="1">Sí, aceptar inscripciones y pagos en línea</option></select></label>
      </div>
      </>}
      <h3>Alumnos del grupo ({dentro.size})</h3>
      <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar alumno" aria-label="Buscar alumno" />
      {!datos.alumnos.length ? <Vacio>No hay alumnos. Créalos en Usuarios.</Vacio> : (
        <ul className="checks">{lista.slice(0, 200).map((a) => (
          <li key={a.id}><label><input type="checkbox" checked={dentro.has(a.id)} onChange={() => alternar(a).catch((x) => alert(x.message))} />
            <span>{a.nombre}{!a.activo && " (inactivo)"}</span></label></li>
        ))}</ul>
      )}
    </div>
  );
}
