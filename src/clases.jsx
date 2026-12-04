import { useMemo, useState } from "react";
import { supabase, q } from "./supabase";
import { Accion, Badge, Vacio } from "./ui";
import { aFecha, aHora, diaCorto, diaHora, enlaceHttps, enlaceValido, inicioSemana, soloHora, sumarDias, unir, useAhora } from "./tiempo";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const hoyISO = () => aFecha(new Date().toISOString());

// Fechas de la "semana tipo": los días elegidos, a la misma hora, durante N semanas desde una fecha
export function generarFechas({ desde, dias, hora, semanas }, ahora = new Date()) {
  if (!desde || !dias.length || !hora) return [];
  const inicio = new Date(`${desde}T00:00`);
  const base = inicioSemana(inicio);
  const [h, m] = hora.split(":").map(Number);
  const fechas = [];
  for (let s = 0; s < semanas; s++) {
    for (const d of [...dias].sort((a, b) => a - b)) {
      const f = sumarDias(base, s * 7 + d);
      f.setHours(h, m, 0, 0);
      if (f >= inicio && f > ahora) fechas.push(f);
    }
  }
  return fechas;
}

// Clases en línea del grupo: el profesor las agenda (una por una o una semana tipo repetida) y el alumno las ve como anuncio
export function ClasesEnLinea({ g, onCambio }) {
  const ahora = useAhora(60000);
  const meta = g.tipo === "grupal" ? g.clases_por_semana : null;
  const clases = useMemo(() => [...(g.clases_online || [])].sort((a, b) => a.inicia.localeCompare(b.inicia)), [g.clases_online]);
  const ultimoEnlace = [...clases].reverse().find((c) => c.enlace)?.enlace || "";

  const [modo, setModo] = useState("semana");
  const [f, setF] = useState({ enlace: ultimoEnlace, duracion: 60, tema: "", fecha: "", hora: "18:00", desde: hoyISO(), semanas: 4 });
  const [dias, setDias] = useState([0, 2, 4]);
  const [ok, setOk] = useState("");
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setOk(""); };

  const existentes = new Set(clases.filter((c) => c.estado !== "cancelada").map((c) => new Date(c.inicia).getTime()));
  const fechas = modo === "semana" ? generarFechas({ desde: f.desde, dias, hora: f.hora, semanas: Math.max(1, Math.min(12, +f.semanas || 1)) }, ahora) : [];
  const nuevas = fechas.filter((d) => !existentes.has(d.getTime()));

  const agendar = async () => {
    setOk("");
    const enlace = enlaceHttps(f.enlace);
    if (!enlaceValido(enlace)) throw new Error("Pon el enlace de la clase (Zoom, Meet, Teams…). Debe empezar con https://");
    const duracion = Math.round(+f.duracion);
    if (!(duracion >= 15 && duracion <= 240)) throw new Error("La duración va de 15 a 240 minutos");
    let inicios;
    if (modo === "una") {
      if (!f.fecha || !f.hora) throw new Error("Elige el día y la hora de la clase");
      const iso = unir(f.fecha, f.hora);
      if (new Date(iso) <= new Date()) throw new Error("Esa hora ya pasó");
      inicios = [iso];
    } else {
      if (!dias.length) throw new Error("Elige al menos un día de la semana");
      if (!nuevas.length) throw new Error("No hay fechas nuevas por agendar con esos datos");
      inicios = nuevas.map((d) => d.toISOString());
    }
    await q(supabase.from("clases_online").insert(inicios.map((inicia) => ({
      grupo_id: g.id, inicia, duracion_min: duracion, enlace, tema: f.tema.trim() || null,
    }))));
    setOk(inicios.length === 1 ? "Clase agendada. Tus alumnos ya la ven en sus anuncios." : `${inicios.length} clases agendadas. Tus alumnos ya las ven en sus anuncios.`);
    onCambio();
  };

  // ----- resumen por semana (la meta cuenta las clases no canceladas, también las que ya pasaron esta semana) -----
  const claveSemana = (d) => aFecha(inicioSemana(new Date(d)).toISOString());
  const actual = claveSemana(ahora), proxima = claveSemana(sumarDias(inicioSemana(ahora), 7));
  const semanas = new Map([[actual, []], [proxima, []]]);
  for (const c of clases) {
    const k = claveSemana(c.inicia);
    if (k < actual) continue;
    if (!semanas.has(k)) semanas.set(k, []);
    semanas.get(k).push(c);
  }
  const agenda = [...semanas.entries()].sort(([a], [b]) => a.localeCompare(b));
  const pasadas = clases.filter((c) => claveSemana(c.inicia) < actual).reverse();
  const cuenta = (lista) => lista.filter((c) => c.estado !== "cancelada").length;

  return (
    <>
      <section className="card">
        <div className="fila-titulo">
          <div><h2 style={{ margin: 0 }}>Agendar clases en línea</h2>
            <p className="soft sm" style={{ margin: "4px 0 0" }}>
              {meta ? <>La meta de este curso es de <b>{meta} clases por semana</b>. </> : null}
              Tus alumnos ven la fecha y el enlace en su plataforma y les avisamos cuándo conectarse.</p></div>
          <div className="seg" role="group" aria-label="Tipo de agenda">
            <button className={modo === "semana" ? "on" : ""} aria-pressed={modo === "semana"} onClick={() => setModo("semana")}>Semana tipo</button>
            <button className={modo === "una" ? "on" : ""} aria-pressed={modo === "una"} onClick={() => setModo("una")}>Una clase</button>
          </div>
        </div>

        <div className="form-grid">
          <label className="span2">Enlace de la clase (Zoom, Meet, Teams…)<input type="url" inputMode="url" value={f.enlace} onChange={set("enlace")} placeholder="https://meet.google.com/abc-defg-hij" /></label>
          {modo === "una" ? (
            <>
              <label>Día<input type="date" value={f.fecha} min={hoyISO()} onChange={set("fecha")} /></label>
              <label>Hora de inicio<input type="time" value={f.hora} onChange={set("hora")} /></label>
            </>
          ) : (
            <>
              <fieldset className="span2 dias">
                <legend>Días de la semana</legend>
                <div className="chips-dias">
                  {DIAS.map((d, i) => (
                    <button key={d} type="button" className={"chip-dia" + (dias.includes(i) ? " si" : "")} aria-pressed={dias.includes(i)}
                      onClick={() => { setDias(dias.includes(i) ? dias.filter((x) => x !== i) : [...dias, i]); setOk(""); }}>{d}</button>
                  ))}
                </div>
                {meta && dias.length !== meta && <p className="aviso-num" style={{ marginTop: 8 }}>Elegiste {dias.length} {dias.length === 1 ? "día" : "días"}; la meta del curso es {meta} por semana.</p>}
              </fieldset>
              <label>Hora de inicio<input type="time" value={f.hora} onChange={set("hora")} /></label>
              <label>Empezando el<input type="date" value={f.desde} min={hoyISO()} onChange={set("desde")} /></label>
              <label>Durante cuántas semanas<input type="number" min={1} max={12} value={f.semanas} onChange={set("semanas")} /></label>
            </>
          )}
          <label>Duración (minutos)<input type="number" min={15} max={240} step={5} value={f.duracion} onChange={set("duracion")} /></label>
          <label className="span2">Tema (opcional)<input value={f.tema} maxLength={120} onChange={set("tema")} placeholder="Ej. Unit 3 · Past simple" /></label>
        </div>

        {modo === "semana" && nuevas.length > 0 && (
          <p className="soft sm vista-previa"><b>Se agendarán {nuevas.length} {nuevas.length === 1 ? "clase" : "clases"}:</b>{" "}
            {nuevas.slice(0, 12).map((d) => diaCorto(d)).join(" · ")}{nuevas.length > 12 ? ` · y ${nuevas.length - 12} más` : ""}
            {fechas.length > nuevas.length && ` (${fechas.length - nuevas.length} ya estaban agendadas)`}</p>
        )}
        <Accion onClick={agendar}>{modo === "una" ? "Agendar clase" : nuevas.length ? `Agendar ${nuevas.length} ${nuevas.length === 1 ? "clase" : "clases"}` : "Agendar clases"}</Accion> {ok && <span className="ok">{ok}</span>}
      </section>

      <section className="card">
        <h2>Próximas clases</h2>
        {agenda.map(([k, lista]) => {
          const n = cuenta(lista);
          const esVacia = !lista.length;
          const faltan = meta ? Math.max(0, meta - n) : 0;
          const inicioS = new Date(`${k}T00:00`);
          return (
            <div key={k} className="semana">
              <div className="semana-cab">
                <b>{k === actual ? "Esta semana" : k === proxima ? "Próxima semana" : `Semana del ${diaCorto(inicioS)}`}</b>
                <span className="soft sm">{diaCorto(inicioS)} – {diaCorto(sumarDias(inicioS, 6))}</span>
                {meta ? <Badge tono={n >= meta ? "verde" : "ambar"}>{n} de {meta} agendadas</Badge> : <Badge tono="gris">{n} agendadas</Badge>}
                {meta && faltan > 0 && <span className="aviso-num" style={{ margin: 0 }}>Faltan {faltan}</span>}
              </div>
              {esVacia ? <p className="empty">Sin clases agendadas en esta semana.</p> : (
                <ul className="lista">{lista.map((c) => <FilaClase key={c.id} c={c} ahora={ahora} onCambio={onCambio} />)}</ul>
              )}
            </div>
          );
        })}
        {pasadas.length > 0 && (
          <details className="pasadas">
            <summary>Clases anteriores ({pasadas.length})</summary>
            <ul className="lista">{pasadas.slice(0, 15).map((c) => (
              <li key={c.id} className="clase-fila pasada">
                <div><b>{diaHora(c.inicia)}</b>{c.tema ? ` · ${c.tema}` : ""}{c.estado === "cancelada" && <> <Badge tono="gris">Cancelada</Badge></>}</div>
              </li>
            ))}</ul>
          </details>
        )}
        {!clases.length && <Vacio>Todavía no hay clases agendadas. Usa el formulario de arriba para programar tu primera semana.</Vacio>}
      </section>
    </>
  );
}

function FilaClase({ c, ahora, onCambio }) {
  const [editando, setEditando] = useState(false);
  const cancelada = c.estado === "cancelada";
  const fin = new Date(new Date(c.inicia).getTime() + c.duracion_min * 60000);
  const enCurso = !cancelada && new Date(c.inicia) <= ahora && ahora < fin;
  const terminada = fin <= ahora;

  const cancelar = async () => {
    await q(supabase.from("clases_online").update({ estado: cancelada ? "programada" : "cancelada" }).eq("id", c.id));
    onCambio();
  };
  const quitar = async () => {
    if (!window.confirm("¿Quitar esta clase de la agenda? Tus alumnos dejarán de verla.")) return;
    await q(supabase.from("clases_online").delete().eq("id", c.id));
    onCambio();
  };

  return (
    <li className={"clase-fila" + (cancelada ? " cancelada" : "") + (terminada ? " pasada" : "")}>
      <div className="tarea-top">
        <div>
          <b>{diaHora(c.inicia)}</b> <span className="soft sm">· {soloHora(c.inicia)}–{soloHora(fin)} ({c.duracion_min} min)</span>
          {c.tema && <p className="sm" style={{ margin: "2px 0 0" }}>{c.tema}</p>}
          <p className="sm" style={{ margin: "2px 0 0" }}><a href={c.enlace} target="_blank" rel="noopener noreferrer">Abrir enlace de la clase</a></p>
        </div>
        <span className="acciones">
          {cancelada && <Badge tono="gris">Cancelada</Badge>}
          {enCurso && <Badge tono="verde">En curso</Badge>}
          {terminada && !cancelada && <Badge tono="gris">Ya se impartió</Badge>}
          <button className="btn ghost sm" onClick={() => setEditando(!editando)} aria-expanded={editando}>{editando ? "Cerrar" : "Editar"}</button>
          <Accion className="btn ghost sm" onClick={cancelar}>{cancelada ? "Reactivar" : "Cancelar clase"}</Accion>
          <Accion className="btn ghost sm" onClick={quitar}>Quitar</Accion>
        </span>
      </div>
      {editando && <EditarClase c={c} onListo={() => { setEditando(false); onCambio(); }} />}
    </li>
  );
}

function EditarClase({ c, onListo }) {
  const [f, setF] = useState({ fecha: aFecha(c.inicia), hora: aHora(c.inicia), duracion: c.duracion_min, enlace: c.enlace, tema: c.tema || "" });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const guardar = async () => {
    const enlace = enlaceHttps(f.enlace);
    if (!enlaceValido(enlace)) throw new Error("El enlace debe empezar con https://");
    if (!f.fecha || !f.hora) throw new Error("Elige el día y la hora");
    const duracion = Math.round(+f.duracion);
    if (!(duracion >= 15 && duracion <= 240)) throw new Error("La duración va de 15 a 240 minutos");
    await q(supabase.from("clases_online").update({ inicia: unir(f.fecha, f.hora), duracion_min: duracion, enlace, tema: f.tema.trim() || null }).eq("id", c.id));
    onListo();
  };
  return (
    <div className="editar">
      <div className="form-grid">
        <label>Día<input type="date" value={f.fecha} onChange={set("fecha")} /></label>
        <label>Hora de inicio<input type="time" value={f.hora} onChange={set("hora")} /></label>
        <label>Duración (minutos)<input type="number" min={15} max={240} step={5} value={f.duracion} onChange={set("duracion")} /></label>
        <label>Tema<input value={f.tema} maxLength={120} onChange={set("tema")} /></label>
        <label className="span2">Enlace<input type="url" value={f.enlace} onChange={set("enlace")} /></label>
      </div>
      <Accion onClick={guardar}>Guardar cambios</Accion>
    </div>
  );
}
