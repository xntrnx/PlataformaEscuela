import { useState } from "react";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion } from "../../ui";
import { CERTIFICACIONES, esDeCert } from "../../certificaciones";

export default function Cursos() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => q(supabase.from("cursos").select("id, nombre, descripcion, unidades(id, orden, titulo), grupos(id)").eq("escuela", perfil.escuela).order("nombre")), [perfil.escuela]);
  const [f, setF] = useState({ nombre: "", descripcion: "", unidades: "" });

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const crear = async () => {
    if (!f.nombre.trim()) throw new Error("Falta el nombre del curso");
    const [c] = await q(supabase.from("cursos").insert({ escuela: perfil.escuela, nombre: f.nombre.trim(), descripcion: f.descripcion.trim() || null }).select("id"));
    const titulos = f.unidades.split("\n").map((s) => s.trim()).filter(Boolean);
    if (titulos.length) await q(supabase.from("unidades").insert(titulos.map((t, i) => ({ curso_id: c.id, orden: i + 1, titulo: t.slice(0, 120) }))));
    setF({ nombre: "", descripcion: "", unidades: "" }); reload();
  };

  const faltan = CERTIFICACIONES.filter((x) => !data.some((c) => esDeCert(c.nombre, x)));
  const agregarCatalogo = async () => {
    if (!window.confirm(`Se crearán ${faltan.length} cursos, uno por certificación del catálogo. Nadie queda inscrito ni se abre ningún grupo. ¿Continuar?`)) return;
    await q(supabase.from("cursos").insert(faltan.map((x) => ({ escuela: perfil.escuela, nombre: x.nombre, descripcion: x.resumen }))));
    reload();
  };

  return (
    <>
      {faltan.length > 0 && (
        <section className="card">
          <h2>Certificaciones del sitio</h2>
          <p className="soft">{faltan.length} de {CERTIFICACIONES.length} certificaciones publicadas todavía no tienen curso. Créalos para poder abrirles grupos: el sitio relaciona cada grupo con su certificación por el nombre del curso.</p>
          <Accion onClick={agregarCatalogo}>Agregar los {faltan.length} cursos que faltan</Accion>
        </section>
      )}
      <section className="card">
        <h2>Nuevo curso</h2>
        <div className="form-grid">
          <label className="span2">Nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} placeholder="Ej. TOEFL iBT" /></label>
          <label className="span2">Descripción<input value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} /></label>
          <label className="span2">Unidades (una por línea, en orden)<textarea rows={5} value={f.unidades} onChange={(e) => setF({ ...f, unidades: e.target.value })} placeholder={"Presentarte y hablar de ti\nRutinas y horarios\nPasado: contar una historia"} /></label>
        </div>
        <Accion onClick={crear}>Crear curso</Accion>
      </section>
      {!data.length ? <section className="card"><Vacio>Aún no hay cursos.</Vacio></section> : data.map((c) => <CursoEditable key={c.id} c={c} onCambio={reload} />)}
    </>
  );
}

function CursoEditable({ c, onCambio }) {
  const [nueva, setNueva] = useState("");
  const unidades = [...c.unidades].sort((a, b) => a.orden - b.orden);
  const agregar = async () => {
    if (!nueva.trim()) throw new Error("Escribe el título de la unidad");
    const orden = (unidades.at(-1)?.orden || 0) + 1;
    await q(supabase.from("unidades").insert({ curso_id: c.id, orden, titulo: nueva.trim().slice(0, 120) }));
    setNueva(""); onCambio();
  };
  const mover = async (i, d) => {
    const a = unidades[i], b = unidades[i + d];
    if (!b) return;
    await q(supabase.from("unidades").update({ orden: b.orden }).eq("id", a.id));
    await q(supabase.from("unidades").update({ orden: a.orden }).eq("id", b.id));
    onCambio();
  };
  const quitar = async (u) => {
    if (!window.confirm(`¿Quitar la unidad "${u.titulo}"? Se borra también su avance en los grupos.`)) return;
    await q(supabase.from("unidades").delete().eq("id", u.id)); onCambio();
  };
  const borrarCurso = async () => {
    if (c.grupos.length) throw new Error("Este curso tiene grupos; bórralos o cámbialos de curso primero");
    if (!window.confirm(`¿Borrar el curso "${c.nombre}"?`)) return;
    await q(supabase.from("cursos").delete().eq("id", c.id)); onCambio();
  };
  return (
    <section className="card">
      <div className="fila-titulo"><div><h2>{c.nombre}</h2><p className="soft sm">{c.descripcion || ""} {c.grupos.length} grupos · {unidades.length} unidades</p></div>
        <Accion className="btn ghost sm" onClick={borrarCurso}>Borrar curso</Accion></div>
      <ol className="unidades">{unidades.map((u, i) => (
        <li key={u.id}><span>{u.titulo}</span>
          <span className="acciones">
            <Accion className="btn ghost sm" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir">↑</Accion>
            <Accion className="btn ghost sm" onClick={() => mover(i, 1)} disabled={i === unidades.length - 1} aria-label="Bajar">↓</Accion>
            <Accion className="btn ghost sm" onClick={() => quitar(u)}>Quitar</Accion>
          </span></li>
      ))}</ol>
      <div className="fila"><input value={nueva} onChange={(e) => setNueva(e.target.value)} placeholder="Nueva unidad" aria-label="Nueva unidad" /><Accion onClick={agregar}>Agregar</Accion></div>
    </section>
  );
}
