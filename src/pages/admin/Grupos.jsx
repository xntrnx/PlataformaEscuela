import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, Tabs, fecha, uno } from "../../ui";

const MODALIDADES = <><option value="en_linea">En línea</option><option value="presencial">Presencial</option><option value="mixta">Mixta</option></>;

async function cargar(escuela) {
  const [grupos, cursos, gente] = await Promise.all([
    q(supabase.from("grupos").select("id, nombre, curso_id, profesor_id, inicio, activo, precio, cupo, inscripcion_abierta, tipo, horario, modalidad, clases_por_semana, grupo_alumnos(alumno_id), planes_particulares(id, clases_contratadas, clases_impartidas)").eq("escuela", escuela).order("activo", { ascending: false }).order("nombre")),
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
  const [tipo, setTipo] = useState("grupal");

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
  const alumno = Object.fromEntries(data.alumnos.map((a) => [a.id, a.nombre]));

  return (
    <>
      <section className="card">
        <h2>Nuevo grupo</h2>
        <Tabs active={tipo} onChange={setTipo} tabs={[["grupal", "Grupo"], ["particular", "Alumno 1 a 1"]]} />
        {tipo === "particular" ? <NuevoParticular datos={data} onCambio={reload} />
          : !data.cursos.length ? <Vacio>Primero crea un curso en la pestaña Cursos.</Vacio> : <>
          <div className="form-grid">
            <label className="span2">Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Ej. A2 sábados enero" /></label>
            <label>Curso<select value={f.curso_id} onChange={(e) => setF({ ...f, curso_id: e.target.value })}><option value="">Elige…</option>{data.cursos.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
            <label>Profesor<select value={f.profesor_id} onChange={(e) => setF({ ...f, profesor_id: e.target.value })}><option value="">Sin asignar</option>{data.profes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
            <label>Inicio<input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></label>
            <label>Horario<input value={f.horario} onChange={(e) => setF({ ...f, horario: e.target.value })} placeholder="Ej. Sábados 10:00–12:00" /></label>
            <label>Modalidad<select value={f.modalidad} onChange={(e) => setF({ ...f, modalidad: e.target.value })}>{MODALIDADES}</select></label>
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
                  <p className="soft sm">{curso[g.curso_id]} · {profe[g.profesor_id] || "sin profesor"} · {g.tipo === "particular"
                    ? `${g.grupo_alumnos.map((x) => alumno[x.alumno_id]).filter(Boolean).join(", ") || "sin alumno"} · ${uno(g.planes_particulares)?.clases_impartidas ?? 0} de ${uno(g.planes_particulares)?.clases_contratadas ?? 0} clases`
                    : `${g.grupo_alumnos.length}${g.cupo ? `/${g.cupo}` : ""} ${!g.cupo && g.grupo_alumnos.length === 1 ? "alumno" : "alumnos"} · inicio ${fecha(g.inicio)}${g.inscripcion_abierta ? " · inscripción abierta" : ""}`}</p></div>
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

// Un alumno de clases 1 a 1 tiene su propio grupo de 1: ahí se le suben unidades, material y tareas
function NuevoParticular({ datos, onCambio }) {
  const vacio = { alumno: "", profesor: "", clases: 8, curso: "", horario: "", modalidad: "en_linea" };
  const [f, setF] = useState(vacio);
  const [ok, setOk] = useState("");
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setOk(""); };
  const conPlan = new Set(datos.grupos.filter((g) => g.tipo === "particular").flatMap((g) => g.grupo_alumnos.map((x) => x.alumno_id)));
  const libres = datos.alumnos.filter((a) => a.activo && !conPlan.has(a.id));

  const crear = async () => {
    setOk("");
    if (!f.alumno) throw new Error("Elige al alumno");
    const clases = Number(f.clases);
    if (!Number.isInteger(clases) || clases < 0 || clases > 200) throw new Error("Las clases contratadas van de 0 a 200");
    await q(supabase.rpc("crear_grupo_particular", {
      p_alumno: f.alumno, p_profesor: f.profesor || null, p_clases: clases, p_curso: f.curso || null, p_horario: f.horario, p_modalidad: f.modalidad,
    }));
    setF({ ...vacio, profesor: f.profesor }); setOk("Grupo 1 a 1 creado. Ya aparece en la lista y en la vista de quien lo imparte."); onCambio();
  };

  if (!libres.length) return (
    <>
      <Vacio>No hay alumnos pendientes de grupo 1 a 1. Da de alta al alumno en <Link to="/admin/usuarios">Usuarios</Link> y regresa aquí.</Vacio>
      {ok && <span className="ok">{ok}</span>}
    </>
  );
  return (
    <>
      <div className="form-grid">
        <label>Alumno<select value={f.alumno} onChange={set("alumno")}><option value="">Elige…</option>{libres.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
        <label>Profesor<select value={f.profesor} onChange={set("profesor")}><option value="">Sin asignar</option>{datos.profes.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
        <label>Clases contratadas<input type="number" min={0} max={200} value={f.clases} onChange={set("clases")} /></label>
        <label>Curso o certificación<select value={f.curso} onChange={set("curso")}><option value="">A la medida (Clases particulares 1 a 1)</option>
          {datos.cursos.filter((c) => c.nombre !== "Clases particulares 1 a 1").map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>
        <label>Horario (opcional)<input value={f.horario} maxLength={120} onChange={set("horario")} placeholder="Ej. Martes y jueves 18:00" /></label>
        <label>Modalidad<select value={f.modalidad} onChange={set("modalidad")}>{MODALIDADES}</select></label>
      </div>
      <Accion onClick={crear}>Crear grupo 1 a 1</Accion> {ok && <span className="ok">{ok}</span>}
      <p className="soft sm" style={{ marginTop: 12 }}>Da de alta el plan sin registrar cobro; el pago se anota en Pagos.</p>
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
      {g.tipo === "particular" && <EditarParticular g={g} upd={upd} onCambio={onCambio} />}
      {g.tipo === "grupal" && <>
      <h3>Clases en línea</h3>
      <div className="form-grid">
        <label>Clases en línea por semana (meta del profesor)<input type="number" min={1} max={7} defaultValue={g.clases_por_semana ?? 3} onBlur={(e) => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 7 && v !== g.clases_por_semana) upd({ clases_por_semana: v }).catch((x) => alert(x.message)); }} /></label>
      </div>
      <h3>Horario e inscripción en línea</h3>
      <div className="form-grid">
        <label>Horario<input defaultValue={g.horario ?? ""} placeholder="Ej. Sábados 10:00–12:00" onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== g.horario) upd({ horario: v }).catch((x) => alert(x.message)); }} /></label>
        <label>Modalidad<select value={g.modalidad || ""} onChange={(e) => upd({ modalidad: e.target.value || null }).catch((x) => alert(x.message))}>
          <option value="">Sin definir</option>{MODALIDADES}</select></label>
        <label>Precio por mes (MXN)<input type="number" min={0} step="0.01" defaultValue={g.precio ?? ""} onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== g.precio) upd({ precio: v }).catch((x) => alert(x.message)); }} /></label>
        <label>Cupo (vacío = sin límite)<input type="number" min={1} defaultValue={g.cupo ?? ""} onBlur={(e) => { const v = e.target.value === "" ? null : Number(e.target.value); if (v !== g.cupo) upd({ cupo: v }).catch((x) => alert(x.message)); }} /></label>
        <label className="span2">Mostrar en la página de inscripción<select value={g.inscripcion_abierta ? "1" : "0"} onChange={(e) => {
          if (e.target.value === "1" && g.precio == null) { alert("Primero ponle precio al grupo."); return; }
          upd({ inscripcion_abierta: e.target.value === "1" }).catch((x) => alert(x.message));
        }}><option value="0">No, inscripción cerrada</option><option value="1">Sí, aceptar inscripciones y pagos en línea</option></select></label>
      </div>
      </>}
      {g.tipo === "particular" ? <p className="sm"><b>Alumno:</b> {datos.alumnos.filter((a) => dentro.has(a.id)).map((a) => a.nombre).join(", ") || "sin alumno"}</p> : <>
      <h3>Alumnos del grupo ({dentro.size})</h3>
      <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar alumno" aria-label="Buscar alumno" />
      {!datos.alumnos.length ? <Vacio>No hay alumnos. Créalos en Usuarios.</Vacio> : (
        <ul className="checks">{lista.slice(0, 200).map((a) => (
          <li key={a.id}><label><input type="checkbox" checked={dentro.has(a.id)} onChange={() => alternar(a).catch((x) => alert(x.message))} />
            <span>{a.nombre}{!a.activo && " (inactivo)"}</span></label></li>
        ))}</ul>
      )}
      </>}
    </div>
  );
}

function EditarParticular({ g, upd, onCambio }) {
  const plan = uno(g.planes_particulares);
  const fallo = (x) => alert(x.message);
  const clases = async (e) => {
    const v = Number(e.target.value);
    if (!plan || v === plan.clases_contratadas) return;
    if (!Number.isInteger(v) || v < plan.clases_impartidas || v > 200) { alert(`Las clases contratadas van de ${plan.clases_impartidas} (ya impartidas) a 200`); e.target.value = plan.clases_contratadas; return; }
    await q(supabase.from("planes_particulares").update({ clases_contratadas: v, actualizado: new Date().toISOString() }).eq("id", plan.id));
    onCambio();
  };
  return (
    <div className="form-grid">
      {plan && <label>Clases contratadas<input type="number" min={plan.clases_impartidas} max={200} defaultValue={plan.clases_contratadas} onBlur={(e) => clases(e).catch(fallo)} /></label>}
      <label>Horario<input defaultValue={g.horario ?? ""} maxLength={120} placeholder="Ej. Martes y jueves 18:00" onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== g.horario) upd({ horario: v }).catch(fallo); }} /></label>
      <label>Modalidad<select value={g.modalidad || ""} onChange={(e) => upd({ modalidad: e.target.value || null }).catch(fallo)}><option value="">Sin definir</option>{MODALIDADES}</select></label>
    </div>
  );
}
