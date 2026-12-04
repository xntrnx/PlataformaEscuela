import { useState } from "react";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fecha, dinero } from "../../ui";

const hoy = () => new Date().toISOString().slice(0, 10);
const estado = (p) => (p.pagado ? "pagado" : p.fecha_limite && p.fecha_limite < hoy() ? "vencido" : "pendiente");
const TONO = { pagado: "verde", vencido: "rojo", pendiente: "ambar" };

async function cargar(escuela) {
  const [pagos, alumnos, grupos] = await Promise.all([
    q(supabase.from("pagos").select("id, alumno_id, concepto, monto, fecha_limite, pagado, metodo").eq("escuela", escuela).order("fecha_limite", { ascending: false }).limit(2000)),
    q(supabase.from("perfiles").select("id, nombre").eq("escuela", escuela).eq("rol", "alumno").order("nombre")),
    q(supabase.from("grupos").select("id, nombre, grupo_alumnos(alumno_id)").eq("escuela", escuela).eq("activo", true).order("nombre")),
  ]);
  return { pagos, alumnos, grupos };
}

export default function Pagos() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.escuela), [perfil.escuela]);
  const [filtro, setFiltro] = useState("abiertos");
  const [buscar, setBuscar] = useState("");
  const [uno, setUno] = useState({ alumno_id: "", concepto: "", monto: "", fecha_limite: "" });
  const [lote, setLote] = useState({ grupo_id: "", concepto: "", monto: "", fecha_limite: "" });
  const [metodo, setMetodo] = useState("transferencia");

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const nombre = Object.fromEntries(data.alumnos.map((a) => [a.id, a.nombre]));
  const mes = hoy().slice(0, 7);
  const cobradoMes = data.pagos.filter((p) => p.pagado?.startsWith(mes)).reduce((s, p) => s + +p.monto, 0);
  const pendiente = data.pagos.filter((p) => estado(p) === "pendiente").reduce((s, p) => s + +p.monto, 0);
  const vencido = data.pagos.filter((p) => estado(p) === "vencido").reduce((s, p) => s + +p.monto, 0);

  const lista = data.pagos
    .filter((p) => filtro === "todos" || (filtro === "abiertos" ? !p.pagado : estado(p) === filtro))
    .filter((p) => !buscar || (nombre[p.alumno_id] || "").toLowerCase().includes(buscar.toLowerCase()) || p.concepto.toLowerCase().includes(buscar.toLowerCase()));

  const validar = (f) => {
    if (!f.concepto.trim()) throw new Error("Falta el concepto");
    if (!(+f.monto >= 0) || f.monto === "") throw new Error("Monto inválido");
  };
  const crearUno = async () => {
    if (!uno.alumno_id) throw new Error("Elige un alumno");
    validar(uno);
    await q(supabase.from("pagos").insert({ escuela: perfil.escuela, alumno_id: uno.alumno_id, concepto: uno.concepto.trim(), monto: +uno.monto, fecha_limite: uno.fecha_limite || null }));
    setUno({ ...uno, alumno_id: "" }); reload();
  };
  const crearLote = async () => {
    const g = data.grupos.find((x) => x.id === lote.grupo_id);
    if (!g) throw new Error("Elige un grupo");
    validar(lote);
    if (!g.grupo_alumnos.length) throw new Error("El grupo no tiene alumnos");
    await q(supabase.from("pagos").insert(g.grupo_alumnos.map((a) => ({ escuela: perfil.escuela, alumno_id: a.alumno_id, concepto: lote.concepto.trim(), monto: +lote.monto, fecha_limite: lote.fecha_limite || null }))));
    reload();
  };
  const pagar = async (p) => { await q(supabase.from("pagos").update({ pagado: hoy(), metodo }).eq("id", p.id)); reload(); };
  const deshacer = async (p) => { await q(supabase.from("pagos").update({ pagado: null, metodo: null }).eq("id", p.id)); reload(); };
  const borrar = async (p) => { if (!window.confirm(`¿Borrar el cargo "${p.concepto}"?`)) return; await q(supabase.from("pagos").delete().eq("id", p.id)); reload(); };

  return (
    <>
      <div className="cifras">
        <div className="cifra"><small>Cobrado este mes</small><b>{dinero(cobradoMes)}</b></div>
        <div className="cifra"><small>Por cobrar</small><b>{dinero(pendiente)}</b></div>
        <div className="cifra alerta"><small>Vencido</small><b>{dinero(vencido)}</b></div>
      </div>

      <div className="grid">
        <section className="card">
          <h2>Cargo a un alumno</h2>
          <div className="form-grid">
            <label className="span2">Alumno<select value={uno.alumno_id} onChange={(e) => setUno({ ...uno, alumno_id: e.target.value })}>
              <option value="">Elige…</option>{data.alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select></label>
            <label className="span2">Concepto<input value={uno.concepto} onChange={(e) => setUno({ ...uno, concepto: e.target.value })} placeholder="Inscripción, mensualidad, libro…" /></label>
            <label>Monto (MXN)<input type="number" min={0} step="0.01" value={uno.monto} onChange={(e) => setUno({ ...uno, monto: e.target.value })} /></label>
            <label>Vence<input type="date" value={uno.fecha_limite} onChange={(e) => setUno({ ...uno, fecha_limite: e.target.value })} /></label>
          </div>
          <Accion onClick={crearUno}>Crear cargo</Accion>
        </section>
        <section className="card">
          <h2>Mensualidad a un grupo</h2>
          <div className="form-grid">
            <label className="span2">Grupo<select value={lote.grupo_id} onChange={(e) => setLote({ ...lote, grupo_id: e.target.value })}>
              <option value="">Elige…</option>{data.grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre} ({g.grupo_alumnos.length})</option>)}</select></label>
            <label className="span2">Concepto<input value={lote.concepto} onChange={(e) => setLote({ ...lote, concepto: e.target.value })} placeholder="Mensualidad enero" /></label>
            <label>Monto por alumno<input type="number" min={0} step="0.01" value={lote.monto} onChange={(e) => setLote({ ...lote, monto: e.target.value })} /></label>
            <label>Vence<input type="date" value={lote.fecha_limite} onChange={(e) => setLote({ ...lote, fecha_limite: e.target.value })} /></label>
          </div>
          <Accion onClick={crearLote}>Crear un cargo por alumno</Accion>
        </section>
      </div>

      <section className="card">
        <div className="fila-titulo">
          <h2>Cargos</h2>
          <div className="fila">
            <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar alumno o concepto" aria-label="Buscar" />
            <select value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtro">
              <option value="abiertos">Sin pagar</option><option value="vencido">Vencidos</option><option value="pagado">Pagados</option><option value="todos">Todos</option>
            </select>
            <select value={metodo} onChange={(e) => setMetodo(e.target.value)} aria-label="Método al registrar pago">
              <option value="transferencia">Pago por transferencia</option><option value="efectivo">Pago en efectivo</option><option value="tarjeta">Pago con tarjeta</option><option value="oxxo">Pago en OXXO</option><option value="otro">Otro método</option>
            </select>
          </div>
        </div>
        {!lista.length ? <Vacio>No hay cargos con este filtro.</Vacio> : (
          <table className="stack"><thead><tr><th>Alumno</th><th>Concepto</th><th>Vence</th><th className="n">Monto</th><th>Estado</th><th></th></tr></thead>
            <tbody>{lista.slice(0, 300).map((p) => {
              const s = estado(p);
              return (
                <tr key={p.id}><td>{nombre[p.alumno_id] || "—"}</td><td>{p.concepto}</td><td>{fecha(p.fecha_limite)}</td><td className="n">{dinero(p.monto)}</td>
                  <td><Badge tono={TONO[s]}>{s === "pagado" ? `Pagado ${fecha(p.pagado)}` : s === "vencido" ? "Vencido" : "Pendiente"}</Badge></td>
                  <td className="acciones">{p.pagado ? <Accion className="btn ghost sm" onClick={() => deshacer(p)}>Deshacer</Accion>
                    : <Accion className="btn sm ok" onClick={() => pagar(p)}>Registrar pago</Accion>}
                    <Accion className="btn ghost sm" onClick={() => borrar(p)}>Borrar</Accion></td></tr>
              );
            })}</tbody></table>
        )}
      </section>
    </>
  );
}
