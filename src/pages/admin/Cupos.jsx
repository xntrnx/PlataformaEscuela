import { useState } from "react";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fecha, fechaHora } from "../../ui";
import { ESCUELA } from "../../escuela";
import { inicioSemana, sumarDias } from "../../tiempo";

const ESTADO_ESPERA = { esperando: ["Esperando", "ambar"], contactado: ["Contactado", "azul"], inscrito: ["Inscrito", "verde"], descartado: ["Descartado", "gris"] };
const ESTADO_SOL = { esperando_pago: "Por confirmar pago", procesando: "Procesando pago", pendiente: "Pago sin terminar" };
const METODO = { transferencia: "transferencia", oxxo: "OXXO", tarjeta: "tarjeta" };
const activa = (e) => e.estado === "esperando" || e.estado === "contactado";
const waLink = (tel, msg) => `https://wa.me/${tel.length === 10 ? "52" + tel : tel}?text=${encodeURIComponent(msg)}`;

async function cargar(escuela) {
  const semana = inicioSemana();
  const [cursos, grupos, sol, espera, miembros, clases] = await Promise.all([
    q(supabase.from("ocupacion_cursos").select("*").eq("escuela", escuela).order("curso")),
    q(supabase.from("ocupacion_grupos").select("*").eq("escuela", escuela).order("grupo")),
    q(supabase.from("solicitudes_inscripcion").select("id, grupo_id, tipo, clases, nombre, email, telefono, estado, metodo, monto, creado")
      .eq("escuela", escuela).in("estado", ["esperando_pago", "procesando", "pendiente"]).order("creado")),
    q(supabase.from("lista_espera").select("*").eq("escuela", escuela).order("creado", { ascending: false })),
    q(supabase.from("grupos").select("id, grupo_alumnos(alumno:perfiles(id, nombre))").eq("escuela", escuela)),
    q(supabase.from("clases_online").select("grupo_id, estado")
      .gte("inicia", semana.toISOString()).lt("inicia", sumarDias(semana, 7).toISOString())),
  ]);
  return {
    cursos, grupos, sol, espera,
    miembros: Object.fromEntries(miembros.map((g) => [g.id, g.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre))])),
    clasesSemana: clases.reduce((m, c) => (c.estado === "cancelada" ? m : { ...m, [c.grupo_id]: (m[c.grupo_id] || 0) + 1 }), {}),
  };
}

export default function Cupos() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.escuela), [perfil.escuela]);
  const [abierto, setAbierto] = useState(null);
  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const confirmar = data.sol.filter((s) => s.estado !== "pendiente");
  const particulares = confirmar.filter((s) => s.tipo === "particular");
  const inscritos = data.cursos.reduce((t, c) => t + c.inscritos, 0);
  const porConfirmar = data.cursos.reduce((t, c) => t + c.por_confirmar, 0) + particulares.length;
  const enLista = data.espera.filter(activa).length;
  const llenos = data.grupos.filter((g) => g.activo && g.cupo && g.inscritos >= g.cupo).length;

  return (
    <>
      <div className="cifras">
        <div className="cifra"><small>Alumnos inscritos</small><b>{inscritos}</b></div>
        <div className={"cifra" + (porConfirmar + enLista ? " alerta" : "")}><small>Alumnos en espera</small><b>{porConfirmar + enLista}</b></div>
        <div className="cifra"><small>Por confirmar su pago</small><b>{porConfirmar}</b></div>
        <div className="cifra"><small>En lista de espera</small><b>{enLista}</b></div>
        <div className={"cifra" + (llenos ? " alerta" : "")}><small>Grupos llenos</small><b>{llenos}</b></div>
      </div>

      <section className="card">
        <h2>Por curso</h2>
        <p className="soft sm"><b>Inscritos</b> son los alumnos dentro de un grupo activo. <b>En espera</b> suma a quienes ya contrataron y esperan que se confirme su pago
          (transferencia, OXXO) y a quienes están en la lista de espera. Toca un curso para ver los nombres.</p>
        {!data.cursos.length ? <Vacio>Aún no hay cursos.</Vacio> : (
          <table className="stack"><thead><tr><th>Curso</th><th className="n">Grupos</th><th className="n">Inscritos</th><th className="n">En espera</th><th className="n">Lugares libres</th><th></th></tr></thead>
            <tbody>{data.cursos.map((c) => {
              const espera = c.por_confirmar + c.en_lista;
              return (
                <tr key={c.curso_id}>
                  <td data-l="Curso"><b>{c.curso}</b></td>
                  <td data-l="Grupos" className="n">{c.grupos_activos}</td>
                  <td data-l="Inscritos" className="n"><b>{c.inscritos}</b></td>
                  <td data-l="En espera" className="n">{espera ? <><Badge tono="ambar">{espera}</Badge><br /><span className="soft sm">{c.por_confirmar} por pagar · {c.en_lista} en lista</span></> : <span className="soft">0</span>}</td>
                  <td data-l="Libres" className="n">{!c.grupos_activos ? <span className="soft">—</span> : c.grupos_sin_limite ? <span className="soft sm">Sin límite</span>
                    : c.lugares_libres === 0 ? <Badge tono="rojo">Lleno</Badge> : c.lugares_libres}</td>
                  <td><button className="btn ghost sm" aria-expanded={abierto === c.curso_id} onClick={() => setAbierto(abierto === c.curso_id ? null : c.curso_id)}>{abierto === c.curso_id ? "Cerrar" : "Ver detalle"}</button></td>
                </tr>
              );
            })}</tbody></table>
        )}
        {particulares.length > 0 && (
          <p className="soft sm" style={{ marginTop: 14 }}><b>Clases 1 a 1:</b> {particulares.length} {particulares.length === 1 ? "contratación espera" : "contrataciones esperan"} confirmación de pago
            ({particulares.map((s) => s.nombre).join(", ")}). Se cuentan en “Por confirmar su pago”.</p>
        )}
      </section>

      {data.cursos.filter((c) => c.curso_id === abierto).map((c) => <Detalle key={c.curso_id} c={c} data={data} onCambio={reload} />)}

      <ListaEspera data={data} escuela={perfil.escuela} onCambio={reload} />
    </>
  );
}

function Detalle({ c, data, onCambio }) {
  const grupos = data.grupos.filter((g) => g.curso_id === c.curso_id);
  return (
    <section className="card">
      <h2>{c.curso}</h2>
      {!grupos.length ? <Vacio>Este curso todavía no tiene grupos.</Vacio> : grupos.map((g) => {
        const gente = data.miembros[g.grupo_id] || [];
        const pagos = data.sol.filter((s) => s.grupo_id === g.grupo_id && s.estado !== "pendiente");
        const sinTerminar = data.sol.filter((s) => s.grupo_id === g.grupo_id && s.estado === "pendiente");
        const lista = data.espera.filter((e) => e.grupo_id === g.grupo_id && activa(e));
        const lleno = g.cupo && g.inscritos >= g.cupo;
        const clasesSem = data.clasesSemana[g.grupo_id] || 0;
        return (
          <div key={g.grupo_id} className="grupo-detalle">
            <div className="tarea-top">
              <div>
                <b>{g.grupo}</b> {g.tipo === "particular" && <Badge tono="azul">1 a 1</Badge>} {!g.activo && <Badge tono="gris">Inactivo</Badge>} {lleno && <Badge tono="rojo">Lleno</Badge>}
                <p className="soft sm">{g.horario || "Sin horario"}{g.inicio ? ` · inicia ${fecha(g.inicio)}` : ""} · {g.inscritos}{g.cupo ? ` de ${g.cupo}` : ""} inscritos
                  {g.tipo === "grupal" && g.activo && <> · clases en línea esta semana: {clasesSem} de {g.clases_por_semana}</>}</p>
              </div>
            </div>
            <div className="tres-col">
              <div><h3>Inscritos ({gente.length})</h3>{gente.length ? <ul className="simple">{gente.map((a) => <li key={a.id}>{a.nombre}</li>)}</ul> : <p className="empty">Nadie todavía.</p>}</div>
              <div><h3>Por confirmar pago ({pagos.length})</h3>{pagos.length ? <ul className="simple">{pagos.map((s) => <li key={s.id}>{s.nombre}<span className="soft sm"> · {ESTADO_SOL[s.estado]}{s.metodo ? ` (${METODO[s.metodo] || s.metodo})` : ""}, {fecha(s.creado)}</span></li>)}</ul> : <p className="empty">Ninguno.</p>}
                {sinTerminar.length > 0 && <p className="soft sm">+ {sinTerminar.length} con el pago sin terminar</p>}</div>
              <div><h3>Lista de espera ({lista.length})</h3>{lista.length ? <ul className="simple">{lista.map((e) => <li key={e.id}>{e.nombre}</li>)}</ul> : <p className="empty">Nadie.</p>}</div>
            </div>
          </div>
        );
      })}
      {data.espera.filter((e) => e.curso_id === c.curso_id && !e.grupo_id && activa(e)).length > 0 && (
        <div className="grupo-detalle">
          <b>En espera del curso, sin grupo elegido</b>
          <ul className="simple">{data.espera.filter((e) => e.curso_id === c.curso_id && !e.grupo_id && activa(e)).map((e) => <li key={e.id}>{e.nombre}</li>)}</ul>
        </div>
      )}
      <button className="btn ghost sm" onClick={onCambio}>Actualizar</button>
    </section>
  );
}

function ListaEspera({ data, escuela, onCambio }) {
  const vacio = { curso_id: "", grupo_id: "", nombre: "", telefono: "", email: "", nota: "" };
  const [f, setF] = useState(vacio);
  const [filtro, setFiltro] = useState("activas");
  const [ok, setOk] = useState("");
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value, ...(k === "curso_id" ? { grupo_id: "" } : {}) }); setOk(""); };
  const curso = Object.fromEntries(data.cursos.map((c) => [c.curso_id, c.curso]));
  const grupo = Object.fromEntries(data.grupos.map((g) => [g.grupo_id, g.grupo]));
  const gruposDelCurso = data.grupos.filter((g) => g.curso_id === f.curso_id && g.tipo === "grupal" && g.activo);

  const agregar = async () => {
    setOk("");
    const tel = f.telefono.replace(/\D/g, "");
    if (!f.curso_id) throw new Error("Elige el curso");
    if (f.nombre.trim().length < 2) throw new Error("Escribe el nombre");
    if (!tel && !f.email.trim()) throw new Error("Pon un WhatsApp o un correo para poder avisarle");
    if (tel && (tel.length < 10 || tel.length > 13)) throw new Error("El WhatsApp debe tener 10 dígitos");
    await q(supabase.from("lista_espera").insert({
      escuela, curso_id: f.curso_id, grupo_id: f.grupo_id || null, nombre: f.nombre.trim(), telefono: tel || null,
      email: f.email.trim().toLowerCase() || null, nota: f.nota.trim() || null,
    }));
    setF({ ...vacio, curso_id: f.curso_id });
    setOk("Anotado en la lista de espera.");
    onCambio();
  };
  const cambiar = async (e, estado) => { await q(supabase.from("lista_espera").update({ estado }).eq("id", e.id)); onCambio(); };
  const quitar = async (e) => {
    if (!window.confirm(`¿Quitar a ${e.nombre} de la lista de espera?`)) return;
    await q(supabase.from("lista_espera").delete().eq("id", e.id));
    onCambio();
  };

  const lista = data.espera.filter((e) => (filtro === "todas" ? true : filtro === "activas" ? activa(e) : e.estado === filtro));

  return (
    <section className="card">
      <h2>Lista de espera</h2>
      <p className="soft sm">Anota a quien quiere entrar a un curso que está lleno o que todavía no abre, para avisarle cuando haya lugar.</p>
      <div className="form-grid">
        <label>Curso<select value={f.curso_id} onChange={set("curso_id")}><option value="">Elige…</option>{data.cursos.map((c) => <option key={c.curso_id} value={c.curso_id}>{c.curso}</option>)}</select></label>
        <label>Grupo (opcional)<select value={f.grupo_id} onChange={set("grupo_id")} disabled={!f.curso_id}><option value="">Cualquier grupo del curso</option>{gruposDelCurso.map((g) => <option key={g.grupo_id} value={g.grupo_id}>{g.grupo}</option>)}</select></label>
        <label className="span2">Nombre<input value={f.nombre} onChange={set("nombre")} /></label>
        <label>WhatsApp (10 dígitos)<input type="tel" value={f.telefono} onChange={set("telefono")} /></label>
        <label>Correo<input type="email" value={f.email} onChange={set("email")} /></label>
        <label className="span2">Nota (opcional)<input value={f.nota} maxLength={300} onChange={set("nota")} placeholder="Ej. prefiere sábados por la mañana" /></label>
      </div>
      <Accion onClick={agregar}>Anotar en la lista</Accion> {ok && <span className="ok">{ok}</span>}

      <div className="fila-titulo" style={{ marginTop: 22 }}>
        <h3 style={{ margin: 0 }}>Personas anotadas</h3>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtro de la lista">
          <option value="activas">En espera o contactadas</option><option value="inscrito">Ya inscritas</option><option value="descartado">Descartadas</option><option value="todas">Todas</option>
        </select>
      </div>
      {!lista.length ? <Vacio>No hay personas con este filtro.</Vacio> : (
        <table className="stack"><thead><tr><th>Persona</th><th>Quiere</th><th>Anotada</th><th>Estado</th><th></th></tr></thead>
          <tbody>{lista.map((e) => (
            <tr key={e.id}>
              <td data-l="Persona"><b>{e.nombre}</b><br /><span className="soft sm">{[e.telefono, e.email].filter(Boolean).join(" · ")}</span>{e.nota && <p className="soft sm" style={{ margin: 0 }}>{e.nota}</p>}</td>
              <td data-l="Quiere">{curso[e.curso_id]}{e.grupo_id && <><br /><span className="soft sm">{grupo[e.grupo_id]}</span></>}</td>
              <td data-l="Anotada">{fechaHora(e.creado)}</td>
              <td data-l="Estado"><select value={e.estado} aria-label={"Estado de " + e.nombre} onChange={(x) => cambiar(e, x.target.value).catch((er) => alert(er.message))}>
                {Object.entries(ESTADO_ESPERA).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select></td>
              <td className="acciones">
                {e.telefono && <a className="btn ghost sm" target="_blank" rel="noopener noreferrer"
                  href={waLink(e.telefono, `Hola ${e.nombre.split(" ")[0]}, te escribimos de ${ESCUELA.nombre}: ya hay un lugar disponible en ${curso[e.curso_id]}. ¿Te gustaría inscribirte?`)}>Avisar por WhatsApp</a>}
                <Accion className="btn ghost sm" onClick={() => quitar(e)}>Quitar</Accion>
              </td>
            </tr>
          ))}</tbody></table>
      )}
    </section>
  );
}
