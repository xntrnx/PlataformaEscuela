import { useState } from "react";
import { supabase, q } from "../../supabase";
import { useAuth } from "../../auth";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fecha, pct } from "../../ui";

const NIV = { PRI: "Principiante", INT: "Intermedio", AVA: "Avanzado" };
const TMP = { CAL: ["Caliente", "rojo"], TIB: ["Tibio", "ambar"], FRI: ["Frío", "azul"] };
const OBJ = { trabajo: "Trabajo", viajes: "Viajes", examen: "Examen", confianza: "Confianza", estudios: "Estudios" };

async function cargar(escuela, dias) {
  const desde = new Date(Date.now() - dias * 864e5).toISOString();
  let ev = [];
  for (let off = 0; off < 50000; off += 1000) {
    const page = await q(supabase.from("eventos").select("creado, sesion, paso, nivel, objetivo, temperatura, origen")
      .eq("escuela", escuela).gte("creado", desde).order("creado", { ascending: false }).range(off, off + 999));
    ev = ev.concat(page);
    if (page.length < 1000) break;
  }
  const ins = await q(supabase.from("inscripciones").select("sesion").eq("escuela", escuela));
  return { ev, insc: new Set(ins.map((x) => x.sesion)) };
}

export default function Prospectos() {
  const { perfil } = useAuth();
  const [dias, setDias] = useState(30);
  const [codigo, setCodigo] = useState("");
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.escuela, dias), [perfil.escuela, dias]);
  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const { ev, insc } = data;
  const pasos = { inicio: new Set(), termino: new Set(), whatsapp: new Set(), contratar: new Set() };
  const info = {};
  ev.forEach((e) => { pasos[e.paso]?.add(e.sesion); if (e.paso !== "inicio") info[e.sesion] = { ...info[e.sesion], ...Object.fromEntries(Object.entries(e).filter(([, v]) => v != null)) }; });
  const todas = new Set([...pasos.inicio, ...pasos.termino, ...pasos.whatsapp, ...pasos.contratar]);
  const interesados = new Set([...pasos.contratar, ...pasos.whatsapp]);
  const inscritos = [...todas].filter((s) => insc.has(s)).length;
  const embudo = [["Empezaron", todas.size], ["Terminaron", pasos.termino.size], ["Empezaron a contratar o escribieron", interesados.size], ["Se inscribieron", inscritos]];

  const origen = {};
  ev.forEach((e) => { const o = (origen[e.origen] ||= { s: new Set(), w: new Set() }); o.s.add(e.sesion); if (e.paso === "whatsapp" || e.paso === "contratar") o.w.add(e.sesion); });
  const filasOrigen = Object.entries(origen).map(([k, o]) => ({ k, s: o.s.size, w: o.w.size, i: [...o.s].filter((x) => insc.has(x)).length })).sort((a, b) => b.s - a.s);
  const leads = [...interesados].map((s) => info[s]).filter(Boolean).sort((a, b) => b.creado.localeCompare(a.creado));

  const marcar = async (s, on) => {
    if (on) await q(supabase.from("inscripciones").delete().eq("sesion", s));
    else await q(supabase.from("inscripciones").upsert({ sesion: s, escuela: perfil.escuela }, { onConflict: "sesion", ignoreDuplicates: true }));
    reload();
  };
  const marcarCodigo = async () => {
    const raw = codigo.toUpperCase();
    const m = raw.match(new RegExp(perfil.escuela + "-([A-HJ-NP-Z2-9]{5})")) || raw.trim().match(/^([A-HJ-NP-Z2-9]{5})$/);
    if (!m) throw new Error("No encontré un código válido (5 caracteres, ej. K7Q2M)");
    await marcar(m[1], false); setCodigo("");
  };

  return (
    <>
      <section className="card destacada">
        <div className="fila-titulo">
          <h2>{inscritos} inscritos de {todas.size} que empezaron el diagnóstico</h2>
          <select value={dias} onChange={(e) => setDias(+e.target.value)} aria-label="Periodo">
            {[7, 30, 90, 365].map((d) => <option key={d} value={d}>Últimos {d} días</option>)}
          </select>
        </div>
        {embudo.map(([t, v], k) => (
          <div className="barra" key={t}><span>{t}</span>
            <div className="barra-track"><div className={"barra-fill" + (k === 3 ? " hot" : "")} style={{ width: (todas.size ? Math.max(2, (v / todas.size) * 100) : 0) + "%" }} /></div>
            <span className="n">{v}{k > 0 && <small> {pct(v, todas.size)}%</small>}</span></div>
        ))}
      </section>

      <section className="card">
        <h2>Marcar inscrito</h2>
        <div className="fila">
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="Código (K7Q2M) o el mensaje de WhatsApp completo" aria-label="Código de sesión" />
          <Accion onClick={marcarCodigo}>Marcar</Accion>
        </div>
      </section>

      <section className="card">
        <h2>Por origen</h2>
        {!filasOrigen.length ? <Vacio>Sin datos en este periodo.</Vacio> : (
          <table className="stack"><thead><tr><th>Origen</th><th className="n">Empezaron</th><th className="n">Contratar/WA</th><th className="n">Inscritos</th><th className="n">Conversión</th></tr></thead>
            <tbody>{filasOrigen.map((r) => <tr key={r.k}><td>{r.k}</td><td className="n">{r.s}</td><td className="n">{r.w}</td><td className="n">{r.i}</td><td className="n">{pct(r.i, r.s)}%</td></tr>)}</tbody></table>
        )}
      </section>

      <section className="card">
        <h2>Últimos interesados</h2>
        {!leads.length ? <Vacio>Nadie ha empezado a contratar en este periodo.</Vacio> : (
          <table className="stack"><thead><tr><th>Fecha</th><th>Código</th><th>Nivel</th><th>Urgencia</th><th>Origen</th><th></th></tr></thead>
            <tbody>{leads.slice(0, 150).map((l) => {
              const on = insc.has(l.sesion);
              return (
                <tr key={l.sesion}><td>{fecha(l.creado)}</td><td><b>{l.sesion}</b></td><td>{NIV[l.nivel] || ""}</td>
                  <td>{TMP[l.temperatura] && <Badge tono={TMP[l.temperatura][1]}>{TMP[l.temperatura][0]}</Badge>}</td>
                  <td>{l.origen}</td>
                  <td><Accion className={"btn sm " + (on ? "ok" : "ghost")} onClick={() => marcar(l.sesion, on)}>{on ? "Inscrito ✓" : "Marcar"}</Accion></td></tr>
              );
            })}</tbody></table>
        )}
      </section>
    </>
  );
}
