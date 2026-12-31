import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion } from "../../ui";
import { CERTIFICACIONES, esDeCert } from "../../certificaciones";

export default function Cursos() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => q(supabase.from("cursos").select("id, nombre, descripcion, grupos(id)").eq("escuela", perfil.escuela).order("nombre")), [perfil.escuela]);
  const [f, setF] = useState({ nombre: "", descripcion: "" });

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const crear = async () => {
    if (!f.nombre.trim()) throw new Error("Falta el nombre del curso");
    await q(supabase.from("cursos").insert({ escuela: perfil.escuela, nombre: f.nombre.trim(), descripcion: f.descripcion.trim() || null }));
    setF({ nombre: "", descripcion: "" }); reload();
  };
  const borrar = async (c) => {
    if (c.grupos.length) throw new Error("Este curso tiene grupos; bórralos o cámbialos de curso primero");
    if (!window.confirm(`¿Borrar el curso "${c.nombre}"?`)) return;
    await q(supabase.from("cursos").delete().eq("id", c.id)); reload();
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
        </div>
        <Accion onClick={crear}>Crear curso</Accion>
        <p className="soft sm" style={{ marginTop: 12 }}>Las unidades, el material y la planeación los captura quien imparte cada grupo. Los alumnos de clases 1 a 1 se dan de alta en <Link to="/admin/grupos">Grupos</Link>.</p>
      </section>
      <section className="card">
        <h2>Cursos ({data.length})</h2>
        {!data.length ? <Vacio>Aún no hay cursos.</Vacio> : (
          <ul className="lista">{data.map((c) => (
            <li key={c.id} className="grupo-admin">
              <div className="tarea-top">
                <div><b>{c.nombre}</b>
                  <p className="soft sm">{c.descripcion ? `${c.descripcion} · ` : ""}{c.grupos.length} {c.grupos.length === 1 ? "grupo" : "grupos"}</p></div>
                <div className="acciones"><Accion className="btn ghost sm" onClick={() => borrar(c)}>Borrar curso</Accion></div>
              </div>
            </li>
          ))}</ul>
        )}
      </section>
    </>
  );
}
