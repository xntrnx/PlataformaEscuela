import { useState } from "react";
import { supabase, q, SITIO } from "../../supabase";
import { useAuth } from "../../auth";
import { ESCUELA } from "../../escuela";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fechaHora, dinero } from "../../ui";
import { Link } from "react-router-dom";
import { DiagnosticoResumen } from "../../diagnostico";

// Registro 1 a 1 sin pago: ya tiene plan cuando la administración le anota sus clases en Grupos
const porAcordar = (s, clasesDe) => s.estado === "registrada" && s.alumno_id && !clasesDe[s.alumno_id];
const estado = (s, clasesDe) => {
  if (s.estado === "registrada") return !s.alumno_id ? ["Registro por revisar", "rojo"]
    : clasesDe[s.alumno_id] ? [`Plan de ${clasesDe[s.alumno_id]} clases`, "verde"] : ["Sin pago · por acordar", "ambar"];
  if (s.estado === "esperando_pago") return s.metodo === "transferencia" ? ["Esperando transferencia", "ambar"] : ["Esperando pago OXXO", "ambar"];
  return ({ pagada: ["Inscrito", "verde"], pendiente: ["Pago sin terminar", "gris"], procesando: ["Procesando", "azul"],
    error: ["Pagado con error", "rojo"], cancelada: ["Cancelada", "gris"], expirada: ["Expirada", "gris"] })[s.estado] || [s.estado, "gris"];
};
const FILTROS = [["activas", "Inscritos y por pagar"], ["registrada", "1 a 1 sin pago"], ["transferencia", "Esperando transferencia"], ["pagada", "Inscritos"], ["error", "Con error"], ["todas", "Todas"]];
const METODO = { tarjeta: "Tarjeta", oxxo: "OXXO", efectivo: "Efectivo", transferencia: "Transferencia", otro: "Otro" };
const folio = (s) => s.id.slice(0, 8).toUpperCase();
const servicioDe = (s) => (s.tipo === "particular" ? (s.clases ? `1 a 1 · ${s.clases} clase(s)` : "clases particulares 1 a 1") : `${s.grupo?.curso?.nombre ?? ""} · ${s.grupo?.nombre ?? ""}`);

async function errorDeFuncion(error) {
  try { const j = await error.context.json(); return j?.error || error.message; } catch { return error.message; }
}
async function invocar(fn, body) {
  const { data, error } = await supabase.functions.invoke(fn, { body });
  if (error) throw new Error(await errorDeFuncion(error));
  if (data?.error) throw new Error(data.error);
  return data;
}
const waAlumno = (tel) => (tel.length === 10 ? "52" + tel : tel);

async function cargar(escuela) {
  const [sol, grupos, planes] = await Promise.all([
    q(supabase.from("solicitudes_inscripcion").select("*, grupo:grupos(nombre, curso:cursos(nombre))").eq("escuela", escuela).order("creado", { ascending: false }).limit(500)),
    q(supabase.from("grupos").select("id, nombre, precio, activo, tipo, curso:cursos(nombre)").eq("escuela", escuela).eq("activo", true).eq("tipo", "grupal").order("nombre")),
    q(supabase.from("planes_particulares").select("alumno_id, clases_contratadas").eq("escuela", escuela)),
  ]);
  return { sol, grupos, clasesDe: Object.fromEntries(planes.map((p) => [p.alumno_id, p.clases_contratadas])) };
}

export default function Inscripciones() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.escuela), [perfil.escuela]);
  const [filtro, setFiltro] = useState("activas");
  const [abierto, setAbierto] = useState(false);
  const [detalle, setDetalle] = useState(null);
  const [f, setF] = useState({ nombre: "", email: "", telefono: "", grupo_id: "", monto: "", metodo: "transferencia", referencia: "" });
  const [ok, setOk] = useState("");

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const { clasesDe } = data;
  const lista = data.sol.filter((s) => filtro === "todas"
    || (filtro === "activas" ? ["pagada", "registrada", "esperando_pago", "error", "procesando"].includes(s.estado)
      : filtro === "transferencia" ? s.estado === "esperando_pago" && s.metodo === "transferencia" : s.estado === filtro));
  const mes = new Date().toISOString().slice(0, 7);
  const delMes = data.sol.filter((s) => s.estado === "pagada" && (s.pagado || "").startsWith(mes));
  const porConfirmar = data.sol.filter((s) => s.estado === "esperando_pago" && s.metodo === "transferencia").length;
  const conAcceso = (s) => s.estado === "pagada" || (s.estado === "registrada" && s.alumno_id);
  const porEnviar = data.sol.filter((s) => conAcceso(s) && s.telefono && !s.acceso_enviado).length;
  const sinAcordar = data.sol.filter((s) => porAcordar(s, clasesDe) || (s.estado === "registrada" && !s.alumno_id)).length;

  const inscribir = async () => {
    setOk("");
    const tel = f.telefono.replace(/\D/g, "");
    if (!f.grupo_id) throw new Error("Elige el grupo");
    if (tel && tel.length !== 10) throw new Error("El WhatsApp debe tener 10 dígitos");
    const r = await invocar("inscripcion", { accion: "manual", ...f, telefono: tel, monto: Number(f.monto) });
    setOk(r.correoEnviado ? `${f.nombre} quedó inscrito y le llegará un correo para crear su contraseña.` : `${f.nombre} quedó inscrito. Mándale su acceso por WhatsApp desde la lista.`);
    setF({ nombre: "", email: "", telefono: "", grupo_id: f.grupo_id, monto: f.monto, metodo: f.metodo, referencia: "" });
    reload();
  };
  const confirmar = async (s) => {
    const ref = window.prompt(`Confirmar transferencia de ${dinero(s.monto)} de ${s.nombre} (folio ${folio(s)}).\nFolio o referencia del banco (opcional):`, "");
    if (ref === null) return;
    await invocar("inscripcion", { accion: "confirmar", solicitud_id: s.id, referencia: ref });
    reload();
  };
  // Si no se pudo mandar correo, genera una contraseña temporal y la incluye en el mensaje
  const enviarWhatsApp = async (s) => {
    const w = window.open("about:blank", "_blank");
    try {
      let acceso = `Te enviamos un correo a ${s.email} para que crees tu contraseña. Después entra aquí con tu correo:`;
      if (!s.correo_enviado && s.alumno_id) {
        const r = await invocar("crear-usuario", { accion: "reiniciar", id: s.alumno_id });
        acceso = `Tu acceso a la plataforma:\nCorreo: ${s.email}\nContraseña temporal: ${r.password}\n\nEntra aquí:`;
      }
      const cierre = porAcordar(s, clasesDe) ? "Cuéntanos cuándo podemos platicar para acordar tus clases y el precio." : "Cualquier duda, respóndenos este mensaje.";
      const msg = `Hola ${s.nombre.split(" ")[0]}, ¡bienvenido a ${ESCUELA.nombre}! Ya estás ${s.estado === "registrada" ? "registrado" : "inscrito"} en ${servicioDe(s)}.\n\n${acceso}\n${SITIO}/#/entrar/alumnos\n\n${cierre}`;
      const url = `https://wa.me/${waAlumno(s.telefono)}?text=${encodeURIComponent(msg)}`;
      if (w) { w.opener = null; w.location.href = url; } else window.location.href = url;
      await q(supabase.from("solicitudes_inscripcion").update({ acceso_enviado: new Date().toISOString() }).eq("id", s.id));
      reload();
    } catch (e) { if (w) w.close(); throw e; }
  };
  const reenviarCorreo = async (s) => {
    await invocar("crear-usuario", { accion: "enviar_enlace", id: s.alumno_id });
    alert(`Se reenvió el correo de acceso a ${s.email}.`);
  };
  const reintentar = async (s) => { await invocar("inscripcion", { accion: "reintentar", solicitud_id: s.id }); reload(); };
  const descartar = async (s) => {
    if (!window.confirm(`¿Descartar el registro de ${s.nombre}?${s.alumno_id ? " Su cuenta y su grupo no se borran: desactívalos en Usuarios y en Grupos." : ""}`)) return;
    await q(supabase.from("solicitudes_inscripcion").update({ estado: "cancelada" }).eq("id", s.id));
    reload();
  };

  return (
    <>
      <div className="cifras">
        <div className="cifra"><small>Inscritos este mes</small><b>{delMes.length}</b></div>
        <div className="cifra"><small>Cobrado este mes</small><b>{dinero(delMes.reduce((t, s) => t + Number(s.monto), 0))}</b></div>
        <div className={"cifra" + (porConfirmar ? " alerta" : "")}><small>Transferencias por confirmar</small><b>{porConfirmar}</b></div>
        <div className={"cifra" + (sinAcordar ? " alerta" : "")}><small>1 a 1 por contactar</small><b>{sinAcordar}</b></div>
        <div className={"cifra" + (porEnviar ? " alerta" : "")}><small>Accesos por enviar</small><b>{porEnviar}</b></div>
      </div>

      <section className="card">
        <div className="fila-titulo">
          <div><h2>Inscribir manualmente</h2><p className="soft sm" style={{ margin: 0 }}>Para quien pagó en efectivo o transferencia sin pasar por la página. Se crea su cuenta, entra al grupo y se registra el pago.</p></div>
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
        <div className="fila-titulo"><h2>Contrataciones</h2>
          <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtro">{FILTROS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></div>
        {sinAcordar > 0 && <p className="soft sm">Los alumnos 1 a 1 se registran sin pagar. Cuando acuerden el precio: anota sus clases y asigna profesor en <Link to="/admin/grupos">Grupos</Link> (Editar) y crea el cargo en <Link to="/admin/pagos">Pagos</Link>.</p>}
        {!lista.length ? <Vacio>No hay contrataciones con este filtro.</Vacio> : (
          <table className="stack"><thead><tr><th>Fecha · folio</th><th>Alumno</th><th>Servicio</th><th className="n">Monto</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>{lista.map((s) => {
              const [et, tono] = estado(s, clasesDe);
              return (
                <tr key={s.id}>
                  <td>{fechaHora(s.pagado || s.creado)}<br /><code className="sm">{folio(s)}</code></td>
                  <td><b>{s.nombre}</b>{s.tutor_nombre && <span className="soft sm"> (contrata {s.tutor_nombre})</span>}<br /><span className="soft sm">{s.email}{s.telefono ? ` · ${s.telefono}` : ""}</span></td>
                  <td>{s.tipo === "particular" && <Badge tono="azul">1 a 1</Badge>} {s.tipo === "particular" && !s.clases ? "Clases particulares" : servicioDe(s)}</td>
                  <td className="n">{s.estado === "registrada" ? <span className="soft">Por acordar</span> : dinero(s.monto)}</td>
                  <td><Badge tono={tono}>{et}</Badge>{s.metodo && s.estado === "pagada" && <span className="soft sm"> {METODO[s.metodo] || s.metodo}</span>}
                    {(s.estado === "error" || (s.estado === "registrada" && !s.alumno_id)) && s.error && <p className="error sm" style={{ margin: "4px 0 0" }}>{s.error}</p>}</td>
                  <td className="acciones">
                    {s.estado === "esperando_pago" && s.metodo === "transferencia" && <Accion className="btn sm ok" onClick={() => confirmar(s)}>Confirmar transferencia</Accion>}
                    {conAcceso(s) && s.telefono && <Accion className={"btn sm " + (s.acceso_enviado ? "ghost" : "ok")} onClick={() => enviarWhatsApp(s)}>{s.acceso_enviado ? "Reenviar acceso" : s.correo_enviado ? "Enviar acceso por WhatsApp" : "Generar contraseña y enviar por WhatsApp"}</Accion>}
                    {conAcceso(s) && s.correo_enviado && <Accion className="btn ghost sm" onClick={() => reenviarCorreo(s)}>Reenviar correo</Accion>}
                    {s.estado === "error" && <Accion className="btn sm" onClick={() => reintentar(s)}>Reintentar</Accion>}
                    {s.estado === "registrada" && !s.alumno_id && s.telefono && <a className="btn sm ghost" href={`https://wa.me/${waAlumno(s.telefono)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                    {s.estado === "registrada" && (porAcordar(s, clasesDe) || !s.alumno_id) && <Accion className="btn ghost sm" onClick={() => descartar(s)}>Descartar</Accion>}
                    {(s.contrato_texto || s.diagnostico) && <button className="btn ghost sm" onClick={() => setDetalle(detalle?.id === s.id ? null : s)}>{detalle?.id === s.id ? "Ocultar" : "Ver detalle"}</button>}
                  </td>
                </tr>
              );
            })}</tbody></table>
        )}
      </section>

      {detalle && (
        <section className="card" id="detalle">
          <div className="fila-titulo"><h2>{detalle.nombre} · folio {folio(detalle)}</h2><button className="btn ghost sm" onClick={() => setDetalle(null)}>Cerrar</button></div>
          {detalle.diagnostico && <><h3>Diagnóstico</h3><DiagnosticoResumen d={detalle.diagnostico} /></>}
          {detalle.contrato_texto && <>
            <h3>Contrato aceptado</h3>
            <p className="soft sm">Versión {detalle.contrato_version} · aceptado el {fechaHora(detalle.contrato_aceptado)}</p>
            <pre className="contrato-guardado">{detalle.contrato_texto}</pre>
          </>}
        </section>
      )}
    </>
  );
}
