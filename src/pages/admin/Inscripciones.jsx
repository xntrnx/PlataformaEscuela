import { useState } from "react";
import { supabase, q, SITIO } from "../../supabase";
import { useAuth } from "../../auth";
import { ESCUELA } from "../../escuela";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fechaHora, dinero } from "../../ui";

const ESTADO = {
  pagada: ["Inscrito", "verde"], esperando_pago: ["Esperando pago OXXO", "ambar"], pendiente: ["Pago sin terminar", "gris"],
  procesando: ["Procesando", "azul"], error: ["Pagado con error", "rojo"], cancelada: ["Cancelada", "gris"], expirada: ["Expirada", "gris"],
};
const FILTROS = [["activas", "Inscritos y por pagar"], ["pagada", "Inscritos"], ["esperando_pago", "Esperando OXXO"], ["error", "Con error"], ["todas", "Todas"]];
const METODO = { tarjeta: "Tarjeta", oxxo: "OXXO", efectivo: "Efectivo", transferencia: "Transferencia", otro: "Otro" };

async function errorDeFuncion(error) {
  try { const j = await error.context.json(); return j?.error || error.message; } catch { return error.message; }
}
async function invocar(body) {
  const { data, error } = await supabase.functions.invoke("inscripcion", { body });
  if (error) throw new Error(await errorDeFuncion(error));
  if (data?.error) throw new Error(data.error);
  return data;
}
const waAlumno = (tel) => (tel.length === 10 ? "52" + tel : tel);

async function cargar(escuela) {
  const [sol, grupos] = await Promise.all([
    q(supabase.from("solicitudes_inscripcion").select("*, grupo:grupos(nombre, curso:cursos(nombre))").eq("escuela", escuela).order("creado", { ascending: false }).limit(500)),
    q(supabase.from("grupos").select("id, nombre, precio, activo, curso:cursos(nombre)").eq("escuela", escuela).eq("activo", true).order("nombre")),
  ]);
  return { sol, grupos };
}

export default function Inscripciones() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.escuela), [perfil.escuela]);
  const [filtro, setFiltro] = useState("activas");
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ nombre: "", email: "", telefono: "", grupo_id: "", monto: "", metodo: "transferencia", referencia: "" });
  const [ok, setOk] = useState("");

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const lista = data.sol.filter((s) => filtro === "todas" || (filtro === "activas" ? ["pagada", "esperando_pago", "error", "procesando"].includes(s.estado) : s.estado === filtro));
  const mes = new Date().toISOString().slice(0, 7);
  const delMes = data.sol.filter((s) => s.estado === "pagada" && (s.pagado || "").startsWith(mes));
  const porEnviar = data.sol.filter((s) => s.estado === "pagada" && s.telefono && !s.acceso_enviado).length;

  const inscribir = async () => {
    setOk("");
    const tel = f.telefono.replace(/\D/g, "");
    if (!f.grupo_id) throw new Error("Elige el grupo");
    if (tel && tel.length !== 10) throw new Error("El WhatsApp debe tener 10 dígitos");
    await invocar({ accion: "manual", ...f, telefono: tel, monto: Number(f.monto) });
    setOk(`${f.nombre} quedó inscrito. Le llegará un correo para crear su contraseña.`);
    setF({ nombre: "", email: "", telefono: "", grupo_id: f.grupo_id, monto: f.monto, metodo: f.metodo, referencia: "" });
    reload();
  };
  const enviarWhatsApp = async (s) => {
    const msg = `Hola ${s.nombre.split(" ")[0]}, ¡bienvenido a ${ESCUELA.nombre}! Ya estás inscrito en ${s.grupo?.curso?.nombre ?? ""} · ${s.grupo?.nombre ?? ""}.\n\nTe enviamos un correo a ${s.email} para que crees tu contraseña. Después entra aquí con tu correo:\n${SITIO}/#/entrar/alumnos\n\nSi no ves el correo, revisa spam o respóndenos este mensaje.`;
    window.open(`https://wa.me/${waAlumno(s.telefono)}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    await q(supabase.from("solicitudes_inscripcion").update({ acceso_enviado: new Date().toISOString() }).eq("id", s.id));
    reload();
  };
  const reenviarCorreo = async (s) => {
    const { error: e } = await supabase.auth.resetPasswordForEmail(s.email, { redirectTo: SITIO + "/" });
    if (e) throw new Error(e.message);
    alert(`Se reenvió el correo de acceso a ${s.email}.`);
  };
  const reintentar = async (s) => { await invocar({ accion: "reintentar", solicitud_id: s.id }); reload(); };

  return (
    <>
      <div className="cifras">
        <div className="cifra"><small>Inscritos este mes</small><b>{delMes.length}</b></div>
        <div className="cifra"><small>Cobrado por inscripciones</small><b>{dinero(delMes.reduce((t, s) => t + Number(s.monto), 0))}</b></div>
        <div className={"cifra" + (porEnviar ? " alerta" : "")}><small>Accesos por enviar (WhatsApp)</small><b>{porEnviar}</b></div>
      </div>

      <section className="card">
        <div className="fila-titulo">
          <div><h2>Inscribir manualmente</h2><p className="soft sm" style={{ margin: 0 }}>Para quien pagó en efectivo o por transferencia. Se crea su cuenta, entra al grupo, se registra el pago y le llega el correo de acceso.</p></div>
          <button className="btn ghost sm" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>{abierto ? "Cerrar" : "Abrir formulario"}</button>
        </div>
        {abierto && (
          <>
            <div className="form-grid">
              <label className="span2">Nombre completo<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></label>
              <label>Correo<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
              <label>WhatsApp (10 dígitos)<input type="tel" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></label>
              <label className="span2">Grupo<select value={f.grupo_id} onChange={(e) => { const g = data.grupos.find((x) => x.id === e.target.value); setF({ ...f, grupo_id: e.target.value, monto: g?.precio ?? f.monto }); }}>
                <option value="">Elige…</option>{data.grupos.map((g) => <option key={g.id} value={g.id}>{g.curso?.nombre} · {g.nombre}</option>)}</select></label>
              <label>Monto pagado (MXN)<input type="number" min={0} step="0.01" value={f.monto} onChange={(e) => setF({ ...f, monto: e.target.value })} /></label>
              <label>Método<select value={f.metodo} onChange={(e) => setF({ ...f, metodo: e.target.value })}>
                <option value="transferencia">Transferencia</option><option value="efectivo">Efectivo</option><option value="tarjeta">Tarjeta (terminal)</option><option value="otro">Otro</option></select></label>
              <label className="span2">Referencia o folio (opcional)<input value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} placeholder="Ej. folio SPEI 0123456" /></label>
            </div>
            <Accion onClick={inscribir}>Confirmar pago e inscribir</Accion> {ok && <span className="ok">{ok}</span>}
          </>
        )}
      </section>

      <section className="card">
        <div className="fila-titulo"><h2>Solicitudes</h2>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtro">{FILTROS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        {!lista.length ? <Vacio>No hay inscripciones con este filtro.</Vacio> : (
          <table className="stack"><thead><tr><th>Fecha</th><th>Alumno</th><th>Grupo</th><th className="n">Monto</th><th>Estado</th><th>Acceso</th></tr></thead>
            <tbody>{lista.map((s) => {
              const [et, tono] = ESTADO[s.estado] || [s.estado, "gris"];
              return (
                <tr key={s.id}>
                  <td>{fechaHora(s.pagado || s.creado)}</td>
                  <td><b>{s.nombre}</b><br /><span className="soft sm">{s.email}{s.telefono ? ` · ${s.telefono}` : ""}</span></td>
                  <td>{s.grupo?.curso?.nombre} · {s.grupo?.nombre}</td>
                  <td className="n">{dinero(s.monto)}</td>
                  <td><Badge tono={tono}>{et}</Badge>{s.metodo && s.estado === "pagada" && <span className="soft sm"> {METODO[s.metodo] || s.metodo}</span>}
                    {s.estado === "error" && s.error && <p className="error sm" style={{ margin: "4px 0 0" }}>{s.error}</p>}</td>
                  <td className="acciones">
                    {s.estado === "pagada" && s.telefono && <Accion className={"btn sm " + (s.acceso_enviado ? "ghost" : "ok")} onClick={() => enviarWhatsApp(s)}>{s.acceso_enviado ? "Reenviar WhatsApp" : "Enviar acceso por WhatsApp"}</Accion>}
                    {s.estado === "pagada" && <Accion className="btn ghost sm" onClick={() => reenviarCorreo(s)}>Reenviar correo</Accion>}
                    {s.estado === "error" && <Accion className="btn sm" onClick={() => reintentar(s)}>Reintentar</Accion>}
                  </td>
                </tr>
              );
            })}</tbody></table>
        )}
      </section>
    </>
  );
}
