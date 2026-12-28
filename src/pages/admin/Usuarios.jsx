import { useState } from "react";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fecha } from "../../ui";
import { AVISO_VERSION } from "../../aviso";

const ROL = { alumno: "Alumno", profesor: "Profesor", admin: "Administración" };

async function llamar(body) {
  const { data, error } = await supabase.functions.invoke("crear-usuario", { body });
  if (error) {
    let msg = error.message;
    try { const j = await error.context.json(); if (j?.error) msg = j.error; } catch { /* sin detalle */ }
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

export default function Usuarios() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => q(supabase.from("perfiles").select("*").eq("escuela", perfil.escuela).order("nombre")), [perfil.escuela]);
  const [f, setF] = useState({ nombre: "", email: "", rol: "alumno", correo: true });
  const [clave, setClave] = useState(null);
  const [filtro, setFiltro] = useState("todos");

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const crear = async () => {
    if (!f.nombre.trim() || !f.email.trim()) throw new Error("Nombre y correo son obligatorios");
    const r = await llamar({ nombre: f.nombre.trim(), email: f.email.trim(), rol: f.rol, enviar_correo: f.correo });
    setClave({ nombre: f.nombre.trim(), email: f.email.trim(), password: r.password, correoEnviado: r.correoEnviado, motivo: r.motivoCorreo });
    setF({ nombre: "", email: "", rol: f.rol, correo: f.correo }); reload();
  };
  const enviarEnlace = async (u) => {
    const r = await llamar({ accion: "enviar_enlace", id: u.id });
    setClave({ nombre: u.nombre, email: r.correo, correoEnviado: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const reiniciar = async (u) => {
    if (!window.confirm(`¿Generar una contraseña nueva para ${u.nombre}?`)) return;
    const r = await llamar({ accion: "reiniciar", id: u.id });
    setClave({ nombre: u.nombre, email: "", password: r.password });
  };
  const actualizar = async (u, cambios) => { await q(supabase.from("perfiles").update(cambios).eq("id", u.id)); reload(); };

  const lista = data.filter((u) => filtro === "todos" || u.rol === filtro);
  const copiar = async () => {
    const txt = `Tu acceso a la plataforma:\n${clave.email ? "Correo: " + clave.email + "\n" : ""}Contraseña: ${clave.password}\n${window.location.href.split("#")[0]}`;
    try { await navigator.clipboard.writeText(txt); setClave({ ...clave, copiado: true }); } catch { /* el usuario puede copiar a mano */ }
  };

  return (
    <>
      <section className="card">
        <h2>Nuevo usuario</h2>
        <div className="form-grid">
          <label className="span2">Nombre completo<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
          <label className="span2">Correo<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label>Rol<select value={f.rol} onChange={(e) => setF({ ...f, rol: e.target.value })}>
            <option value="alumno">Alumno</option><option value="profesor">Profesor</option><option value="admin">Administración</option></select></label>
        </div>
        <label className="check-inline" style={{ margin: "4px 0 14px" }}><input type="checkbox" checked={f.correo} onChange={(e) => setF({ ...f, correo: e.target.checked })} />
          Mandarle un correo para que cree su contraseña</label>
        <Accion onClick={crear}>Crear usuario</Accion>
        {clave && (
          <div className="clave" role="status">
            {clave.correoEnviado ? (
              <>
                <p><b>{clave.nombre}</b>: le mandamos un correo a <b>{clave.email}</b> con el enlace para crear su contraseña.</p>
                <p className="soft sm">Si no lo ve en unos minutos, que revise la carpeta de spam. Desde la lista puedes reenviarlo con “Enviar enlace”.</p>
              </>
            ) : (
              <>
                {clave.motivo && <p className="soft sm"><b>No pudimos mandar el correo.</b> {clave.motivo} La cuenta ya quedó creada con una contraseña temporal.</p>}
                <p><b>{clave.nombre}</b>: contraseña temporal <code>{clave.password}</code></p>
                <p className="soft sm">Se muestra solo esta vez. Mándasela por WhatsApp; puede cambiarla después o pedirte otra.</p>
                <button className="btn ghost sm" onClick={copiar}>{clave.copiado ? "Copiado ✓" : "Copiar mensaje de acceso"}</button>
              </>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <div className="fila-titulo"><h2>Usuarios ({lista.length})</h2>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por rol">
            <option value="todos">Todos</option><option value="alumno">Alumnos</option><option value="profesor">Profesores</option><option value="admin">Administración</option>
          </select></div>
        {!lista.length ? <Vacio>Sin usuarios.</Vacio> : (
          <table className="stack"><thead><tr><th>Nombre</th><th>Rol</th><th>Estado</th><th>Aviso de privacidad</th><th></th></tr></thead>
            <tbody>{lista.map((u) => (
              <tr key={u.id}><td><b>{u.nombre}</b></td>
                <td>{u.id === perfil.id ? ROL[u.rol] : (
                  <select value={u.rol} aria-label={"Rol de " + u.nombre} onChange={(e) => actualizar(u, { rol: e.target.value }).catch((x) => alert(x.message))}>
                    <option value="alumno">Alumno</option><option value="profesor">Profesor</option><option value="admin">Administración</option></select>)}</td>
                <td>{u.activo ? <Badge tono="verde">Activo</Badge> : <Badge tono="gris">Inactivo</Badge>}</td>
                <td>{u.rol !== "alumno" ? "" : u.aviso_version === AVISO_VERSION ? <span className="sm">Aceptado {fecha(u.aviso_aceptado)}</span> : <Badge tono="ambar">Pendiente</Badge>}</td>
                <td className="acciones">{u.id !== perfil.id && <>
                  <Accion className="btn ghost sm" onClick={() => actualizar(u, { activo: !u.activo })}>{u.activo ? "Desactivar" : "Activar"}</Accion>
                  <Accion className="btn ghost sm" onClick={() => enviarEnlace(u)}>Enviar enlace</Accion>
                  <Accion className="btn ghost sm" onClick={() => reiniciar(u)}>Nueva contraseña</Accion></>}</td></tr>
            ))}</tbody></table>
        )}
      </section>
    </>
  );
}
