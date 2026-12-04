import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useLoad, Tabs, Cargando, Fallo, Vacio, Accion, Badge, fecha, fechaHora } from "../../ui";
import { aFecha, aHora, unir } from "../../tiempo";

const LETRAS = "ABCDEF";
const porOrden = (a, b) => a.orden - b.orden;

async function cargar(id) {
  const ex = await q(supabase.from("examenes")
    .select(`id, titulo, fecha, puntos, automatico, publicado, cierra, mostrar_respuestas,
             grupo:grupos(id, nombre, grupo_alumnos(alumno:perfiles(id, nombre))),
             calificaciones_examen(alumno_id, puntaje, comentario),
             examen_preguntas(id, orden, enunciado, puntos, examen_opciones(id, orden, texto)),
             examen_intentos(id, alumno_id, aciertos, total, puntaje, enviado)`)
    .eq("id", id).single());
  let claves = [], respuestas = [];
  if (ex.automatico) {
    const pids = ex.examen_preguntas.map((p) => p.id), iids = ex.examen_intentos.map((i) => i.id);
    [claves, respuestas] = await Promise.all([
      pids.length ? q(supabase.from("examen_claves").select("pregunta_id, opcion_id").in("pregunta_id", pids)) : [],
      iids.length ? q(supabase.from("examen_respuestas").select("intento_id, pregunta_id, correcta").in("intento_id", iids)) : [],
    ]);
  }
  return { ex, claves: Object.fromEntries(claves.map((c) => [c.pregunta_id, c.opcion_id])), respuestas };
}

export default function Examen() {
  const { id } = useParams();
  const { data, error, loading, reload } = useLoad(() => cargar(id), [id]);
  const [tab, setTab] = useState(null);
  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const { ex, claves, respuestas } = data;
  const alumnos = ex.grupo.grupo_alumnos.map((x) => x.alumno).filter(Boolean).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const pestana = tab || (ex.publicado ? "resultados" : "preguntas");

  return (
    <>
      <p className="migas"><Link to={`/profesor/grupo/${ex.grupo.id}`}>← {ex.grupo.nombre}</Link></p>
      <h1>{ex.titulo}</h1>
      <p className="soft">
        {ex.fecha ? `${fecha(ex.fecha)} · ` : ""}Vale {ex.puntos} puntos{" "}
        {ex.automatico ? <><Badge tono="azul">Automático</Badge> {ex.publicado ? <Badge tono="verde">Publicado</Badge> : <Badge tono="gris">Borrador</Badge>}</> : <Badge tono="gris">Manual</Badge>}
      </p>
      {!ex.automatico ? <Calificaciones ex={ex} alumnos={alumnos} onCambio={reload} /> : (
        <>
          <Tabs active={pestana} onChange={setTab} tabs={[["preguntas", `Preguntas (${ex.examen_preguntas.length})`], ["resultados", "Resultados"], ["ajustes", "Ajustes"]]} />
          {pestana === "preguntas" && <Preguntas ex={ex} claves={claves} respuestas={respuestas} onCambio={reload} />}
          {pestana === "resultados" && <Calificaciones ex={ex} alumnos={alumnos} onCambio={reload} />}
          {pestana === "ajustes" && <Ajustes ex={ex} onCambio={reload} />}
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Preguntas de opción múltiple
// ---------------------------------------------------------------------------
function Preguntas({ ex, claves, respuestas, onCambio }) {
  const preguntas = [...ex.examen_preguntas].sort(porOrden);
  const bloqueado = ex.examen_intentos.length > 0;
  const [editando, setEditando] = useState(preguntas.length ? null : "nueva"); // "nueva" | id de pregunta
  const [importar, setImportar] = useState(false);
  const totalPuntos = preguntas.reduce((s, p) => s + Number(p.puntos), 0);

  const publicar = async () => {
    await q(supabase.from("examenes").update({ publicado: !ex.publicado }).eq("id", ex.id));
    onCambio();
  };
  const mover = async (i, d) => {
    const a = preguntas[i], b = preguntas[i + d];
    if (!b) return;
    await q(supabase.from("examen_preguntas").update({ orden: b.orden }).eq("id", a.id));
    await q(supabase.from("examen_preguntas").update({ orden: a.orden }).eq("id", b.id));
    onCambio();
  };
  const quitar = async (p) => {
    if (!window.confirm("¿Quitar esta pregunta del examen?")) return;
    await q(supabase.from("examen_preguntas").delete().eq("id", p.id));
    onCambio();
  };
  const aciertos = (p) => {
    const r = respuestas.filter((x) => x.pregunta_id === p.id);
    return r.length ? Math.round((r.filter((x) => x.correcta).length / r.length) * 100) : null;
  };

  return (
    <>
      <section className="card">
        <div className="fila-titulo">
          <div>
            <h2 style={{ margin: 0 }}>{ex.publicado ? "El examen está publicado" : "El examen es un borrador"}</h2>
            <p className="soft sm" style={{ margin: "4px 0 0" }}>
              {ex.publicado ? "Tus alumnos ya lo ven y lo pueden presentar una sola vez." : "Tus alumnos todavía no lo ven. Publícalo cuando tengas listas todas las preguntas."}
              {" "}Cada pregunta aporta su parte de los {ex.puntos} puntos del examen{preguntas.length ? ` (la suma de pesos es ${totalPuntos})` : ""}.</p>
          </div>
          <Accion className={"btn" + (ex.publicado ? " ghost" : " ok")} onClick={publicar} disabled={!ex.publicado && !preguntas.length}>
            {ex.publicado ? "Pasar a borrador" : "Publicar examen"}</Accion>
        </div>
        {bloqueado && <p className="aviso-num" style={{ margin: 0 }}>{ex.examen_intentos.length} {ex.examen_intentos.length === 1 ? "alumno ya presentó" : "alumnos ya presentaron"} este examen, así que sus preguntas ya no se pueden cambiar. Si necesitas corregir algo, crea otro examen.</p>}
      </section>

      {!bloqueado && (
        <section className="card">
          <div className="fila-titulo">
            <h2 style={{ margin: 0 }}>{editando && editando !== "nueva" ? "Editar pregunta" : "Agregar pregunta"}</h2>
            <button className="btn ghost sm" onClick={() => setImportar(!importar)} aria-expanded={importar}>{importar ? "Cerrar importación" : "Pegar varias preguntas"}</button>
          </div>
          {importar ? <Importar examenId={ex.id} onListo={() => { setImportar(false); onCambio(); }} /> : editando ? (
            <FormPregunta key={editando} examenId={ex.id}
              inicial={editando === "nueva" ? null : preguntas.find((p) => p.id === editando)} claveInicial={claves[editando]}
              onGuardada={() => onCambio()} onListo={() => { setEditando(null); onCambio(); }} onCancelar={preguntas.length ? () => setEditando(null) : null} />
          ) : <button className="btn" onClick={() => setEditando("nueva")}>+ Nueva pregunta</button>}
        </section>
      )}

      <section className="card">
        <h2>Preguntas del examen ({preguntas.length})</h2>
        {!preguntas.length ? <Vacio>Todavía no hay preguntas. Agrega la primera arriba.</Vacio> : (
          <ol className="preguntas">{preguntas.map((p, i) => {
            const ac = aciertos(p);
            return (
              <li key={p.id} className="pregunta-card">
                <div className="tarea-top">
                  <div>
                    <b>{p.enunciado}</b>
                    <p className="soft sm" style={{ margin: "2px 0 0" }}>Peso {Number(p.puntos)}{ac != null && <> · {ac}% acertó</>}</p>
                  </div>
                  {!bloqueado && (
                    <span className="acciones">
                      <Accion className="btn ghost sm" onClick={() => mover(i, -1)} disabled={i === 0} aria-label="Subir pregunta">↑</Accion>
                      <Accion className="btn ghost sm" onClick={() => mover(i, 1)} disabled={i === preguntas.length - 1} aria-label="Bajar pregunta">↓</Accion>
                      <button className="btn ghost sm" onClick={() => { setImportar(false); setEditando(p.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Editar</button>
                      <Accion className="btn ghost sm" onClick={() => quitar(p)}>Quitar</Accion>
                    </span>
                  )}
                </div>
                <ul className="opciones-lista">{[...p.examen_opciones].sort(porOrden).map((o, k) => (
                  <li key={o.id} className={claves[p.id] === o.id ? "correcta" : ""}>
                    <i>{LETRAS[k]}</i><span>{o.texto}</span>{claves[p.id] === o.id && <Badge tono="verde">Correcta</Badge>}
                  </li>
                ))}</ul>
              </li>
            );
          })}</ol>
        )}
      </section>
    </>
  );
}

const opcionesVacias = () => Array.from({ length: 4 }, () => ({ texto: "", correcta: false }));

function FormPregunta({ examenId, inicial, claveInicial, onGuardada, onListo, onCancelar }) {
  const [enun, setEnun] = useState(inicial?.enunciado || "");
  const [puntos, setPuntos] = useState(inicial ? Number(inicial.puntos) : 1);
  const [ops, setOps] = useState(() => inicial
    ? [...inicial.examen_opciones].sort(porOrden).map((o) => ({ texto: o.texto, correcta: o.id === claveInicial }))
    : opcionesVacias());
  const [ok, setOk] = useState("");

  const setOp = (i, c) => { setOps(ops.map((o, k) => (k === i ? { ...o, ...c } : o))); setOk(""); };
  const marcar = (i) => { setOps(ops.map((o, k) => ({ ...o, correcta: k === i }))); setOk(""); };

  const guardar = async () => {
    setOk("");
    const llenas = ops.filter((o) => o.texto.trim());
    if (!enun.trim()) throw new Error("Escribe la pregunta");
    if (llenas.length < 2) throw new Error("Escribe al menos dos opciones");
    if (llenas.filter((o) => o.correcta).length !== 1) throw new Error("Marca cuál es la opción correcta");
    if (!(Number(puntos) > 0)) throw new Error("El peso de la pregunta debe ser mayor que cero");
    await q(supabase.rpc("guardar_pregunta", {
      p_examen: examenId, p_pregunta: inicial?.id ?? null, p_enunciado: enun.trim(), p_puntos: Number(puntos),
      p_opciones: llenas.map((o) => ({ texto: o.texto.trim(), correcta: o.correcta })),
    }));
    if (inicial) return onListo();
    setEnun(""); setOps(opcionesVacias()); setOk("Pregunta guardada. Puedes agregar la siguiente.");
    onGuardada();
  };

  return (
    <div className="form-pregunta">
      <label>Pregunta<textarea rows={2} maxLength={1000} value={enun} onChange={(e) => { setEnun(e.target.value); setOk(""); }} placeholder="Ej. She ___ to school every day." /></label>
      <fieldset className="opciones-edit">
        <legend>Opciones: marca la correcta</legend>
        {ops.map((o, i) => (
          <div key={i} className={"opcion-edit" + (o.correcta ? " correcta" : "")}>
            <input type="radio" name="correcta" checked={o.correcta} onChange={() => marcar(i)} aria-label={`Opción ${LETRAS[i]} es la correcta`} />
            <i aria-hidden="true">{LETRAS[i]}</i>
            <input value={o.texto} maxLength={500} onChange={(e) => setOp(i, { texto: e.target.value })} aria-label={`Texto de la opción ${LETRAS[i]}`} placeholder={`Opción ${LETRAS[i]}`} />
            {ops.length > 2 && <button type="button" className="btn ghost sm" onClick={() => { setOps(ops.filter((_, k) => k !== i)); setOk(""); }} aria-label={`Quitar opción ${LETRAS[i]}`}>✕</button>}
          </div>
        ))}
        {ops.length < 6 && <button type="button" className="btn ghost sm" onClick={() => setOps([...ops, { texto: "", correcta: false }])}>+ Agregar opción</button>}
      </fieldset>
      <div className="form-grid" style={{ marginTop: 14 }}>
        <label>Peso de la pregunta<input className="corto" type="number" min={0.5} max={1000} step="0.5" value={puntos} onChange={(e) => setPuntos(e.target.value)} /></label>
      </div>
      <Accion onClick={guardar}>{inicial ? "Guardar cambios" : "Guardar pregunta"}</Accion>{" "}
      {onCancelar && <button className="btn ghost" onClick={onCancelar}>Cancelar</button>} {ok && <span className="ok">{ok}</span>}
    </div>
  );
}

// "1. Pregunta" + opciones una por línea; la correcta lleva * al inicio; las preguntas se separan con una línea en blanco
export function parsearPreguntas(texto) {
  return texto.replace(/\r/g, "").split(/\n\s*\n/)
    .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean)).filter((b) => b.length)
    .map((lineas, i) => {
      const enunciado = lineas[0].replace(/^\d+\s*[.)-]\s*/, "").trim();
      const opciones = lineas.slice(1).map((l) => ({ correcta: l.startsWith("*"), texto: l.replace(/^\*\s*/, "").replace(/^[a-fA-F][.)]\s+/, "").trim() }));
      const errores = [];
      if (opciones.length < 2) errores.push("necesita al menos 2 opciones");
      if (opciones.length > 6) errores.push("tiene más de 6 opciones");
      const n = opciones.filter((o) => o.correcta).length;
      if (n === 0) errores.push("marca la correcta con *");
      if (n > 1) errores.push("tiene más de una correcta");
      if (opciones.some((o) => !o.texto)) errores.push("hay una opción vacía");
      return { n: i + 1, enunciado, opciones, errores };
    });
}

const EJEMPLO = `1. ¿Cuál es la capital de Francia?
*París
Roma
Madrid

2. She ___ to school every day.
goes
*go
going`;

function Importar({ examenId, onListo }) {
  const [texto, setTexto] = useState("");
  const [peso, setPeso] = useState(1);
  const [ok, setOk] = useState("");
  const bloques = parsearPreguntas(texto);
  const malas = bloques.filter((b) => b.errores.length);

  const importar = async () => {
    setOk("");
    if (!bloques.length) throw new Error("Pega al menos una pregunta");
    if (malas.length) throw new Error(`Corrige la pregunta ${malas[0].n}: ${malas[0].errores[0]}`);
    let hechas = 0;
    try {
      for (const b of bloques) {
        await q(supabase.rpc("guardar_pregunta", { p_examen: examenId, p_pregunta: null, p_enunciado: b.enunciado, p_puntos: Number(peso) || 1,
          p_opciones: b.opciones.map((o) => ({ texto: o.texto, correcta: o.correcta })) }));
        hechas++;
      }
    } catch (e) {
      throw new Error(`Se guardaron ${hechas} de ${bloques.length}. La pregunta ${hechas + 1} falló: ${e.message}`);
    }
    onListo();
  };

  return (
    <>
      <p className="soft sm">Una pregunta por bloque, separadas por una línea en blanco. Cada opción va en su línea y la <b>correcta empieza con *</b>.</p>
      <textarea rows={10} value={texto} onChange={(e) => { setTexto(e.target.value); setOk(""); }} placeholder={EJEMPLO} aria-label="Preguntas a importar" />
      <div className="form-grid" style={{ marginTop: 12 }}>
        <label>Peso de cada pregunta<input className="corto" type="number" min={0.5} step="0.5" value={peso} onChange={(e) => setPeso(e.target.value)} /></label>
      </div>
      {bloques.length > 0 && (
        <p className={malas.length ? "error" : "ok"} style={{ marginLeft: 0 }}>
          {malas.length ? `Revisa: ${malas.map((b) => `pregunta ${b.n} (${b.errores[0]})`).join("; ")}` : `${bloques.length} ${bloques.length === 1 ? "pregunta lista" : "preguntas listas"} para importar`}</p>
      )}
      <Accion onClick={importar} disabled={!bloques.length || malas.length > 0}>Importar {bloques.length || ""} {bloques.length === 1 ? "pregunta" : "preguntas"}</Accion> {ok && <span className="ok">{ok}</span>}
    </>
  );
}

// ---------------------------------------------------------------------------
// Resultados y captura manual de calificaciones
// ---------------------------------------------------------------------------
function Calificaciones({ ex, alumnos, onCambio }) {
  const [vals, setVals] = useState({});
  const [ok, setOk] = useState("");
  useEffect(() => {
    setVals(Object.fromEntries(ex.calificaciones_examen.map((c) => [c.alumno_id, { p: c.puntaje, c: c.comentario || "" }])));
  }, [ex]);
  const intento = Object.fromEntries(ex.examen_intentos.map((i) => [i.alumno_id, i]));
  const set = (aid, k, v) => { setOk(""); setVals({ ...vals, [aid]: { p: "", c: "", ...vals[aid], [k]: v } }); };

  const guardar = async () => {
    const filas = [];
    for (const a of alumnos) {
      const v = vals[a.id];
      if (!v || v.p === "" || v.p == null) continue;
      const n = Number(v.p);
      if (Number.isNaN(n) || n < 0 || n > ex.puntos) throw new Error(`${a.nombre}: la calificación va de 0 a ${ex.puntos}`);
      filas.push({ examen_id: ex.id, alumno_id: a.id, puntaje: n, comentario: (v.c || "").trim() || null });
    }
    if (!filas.length) throw new Error("No hay calificaciones para guardar");
    await q(supabase.from("calificaciones_examen").upsert(filas, { onConflict: "examen_id,alumno_id" }));
    setOk(`Guardadas ${filas.length} calificaciones`);
    onCambio();
  };
  // El alumno puede volver a presentar: se borra su intento y su calificación
  const nuevoIntento = async (a) => {
    if (!window.confirm(`¿Permitir que ${a.nombre} presente el examen otra vez? Se borra su resultado actual.`)) return;
    await q(supabase.from("examen_intentos").delete().eq("examen_id", ex.id).eq("alumno_id", a.id));
    await q(supabase.from("calificaciones_examen").delete().eq("examen_id", ex.id).eq("alumno_id", a.id));
    onCambio();
  };

  const presentaron = ex.examen_intentos.length;
  const promedio = presentaron ? (ex.examen_intentos.reduce((s, i) => s + Number(i.puntaje), 0) / presentaron).toFixed(1) : null;

  return (
    <section className="card">
      {ex.automatico && (
        <p className="soft sm">
          {presentaron} de {alumnos.length} presentaron{promedio != null && <> · promedio automático {promedio} de {ex.puntos}</>}. Las calificaciones se guardan solas al entregar el alumno;
          puedes ajustar un puntaje a mano si hace falta.</p>
      )}
      {!alumnos.length ? <Vacio>El grupo no tiene alumnos.</Vacio> : (
        <>
          <table className="stack"><thead><tr><th>Alumno</th>{ex.automatico && <th>Estado</th>}<th>Puntaje</th><th>Comentario</th>{ex.automatico && <th></th>}</tr></thead>
            <tbody>{alumnos.map((a) => (
              <tr key={a.id}><td data-l="Alumno"><b>{a.nombre}</b></td>
                {ex.automatico && <td data-l="Estado">{intento[a.id]
                  ? <><Badge tono="verde">Presentó</Badge> <span className="soft sm">{intento[a.id].aciertos}/{intento[a.id].total} · {fechaHora(intento[a.id].enviado)}</span></>
                  : <Badge tono="gris">Pendiente</Badge>}</td>}
                <td data-l="Puntaje"><input className="corto" type="number" min={0} max={ex.puntos} step="0.5" aria-label={"Puntaje de " + a.nombre} value={vals[a.id]?.p ?? ""} onChange={(e) => set(a.id, "p", e.target.value)} /></td>
                <td data-l="Comentario"><input aria-label={"Comentario para " + a.nombre} value={vals[a.id]?.c ?? ""} onChange={(e) => set(a.id, "c", e.target.value)} /></td>
                {ex.automatico && <td>{intento[a.id] && <Accion className="btn ghost sm" onClick={() => nuevoIntento(a)}>Permitir otro intento</Accion>}</td>}</tr>
            ))}</tbody></table>
          <Accion onClick={guardar}>Guardar calificaciones</Accion> {ok && <span className="ok">{ok}</span>}
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Ajustes del examen automático
// ---------------------------------------------------------------------------
function Ajustes({ ex, onCambio }) {
  const navigate = useNavigate();
  const [v, setV] = useState({ titulo: ex.titulo, fecha: ex.fecha || "", puntos: ex.puntos, cierraF: aFecha(ex.cierra), cierraH: ex.cierra ? aHora(ex.cierra) : "23:59", mostrar: ex.mostrar_respuestas });
  const [ok, setOk] = useState("");
  const bloqueado = ex.examen_intentos.length > 0;
  const set = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setOk(""); };

  const guardar = async () => {
    if (!v.titulo.trim()) throw new Error("El título no puede quedar vacío");
    await q(supabase.from("examenes").update({
      titulo: v.titulo.trim(), fecha: v.fecha || null, puntos: Math.round(+v.puntos) || ex.puntos,
      cierra: v.cierraF ? unir(v.cierraF, v.cierraH || "23:59") : null, mostrar_respuestas: v.mostrar === true || v.mostrar === "true",
    }).eq("id", ex.id));
    setOk("Guardado");
    onCambio();
  };
  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar el examen "${ex.titulo}"? Se borran sus preguntas y las calificaciones de todos los alumnos.`)) return;
    await q(supabase.from("examenes").delete().eq("id", ex.id));
    navigate(`/profesor/grupo/${ex.grupo.id}`);
  };

  return (
    <section className="card">
      <div className="form-grid">
        <label className="span2">Título<input value={v.titulo} onChange={set("titulo")} /></label>
        <label>Fecha<input type="date" value={v.fecha} onChange={set("fecha")} /></label>
        <label>Puntos del examen<input type="number" min={1} max={1000} value={v.puntos} onChange={set("puntos")} disabled={bloqueado} /></label>
        <label>Se puede presentar hasta<input type="date" value={v.cierraF} onChange={set("cierraF")} /></label>
        <label>Hora de cierre<input type="time" value={v.cierraH} onChange={set("cierraH")} disabled={!v.cierraF} /></label>
        <label className="span2">Al terminar, el alumno ve…
          <select value={String(v.mostrar)} onChange={set("mostrar")}>
            <option value="true">Su calificación y cuáles respondió bien o mal, con la respuesta correcta</option>
            <option value="false">Solo su calificación</option>
          </select></label>
      </div>
      {bloqueado && <p className="soft sm">Los puntos del examen no se pueden cambiar porque ya hay alumnos que lo presentaron.</p>}
      <Accion onClick={guardar}>Guardar ajustes</Accion> {ok && <span className="ok">{ok}</span>}
      <h3>Eliminar examen</h3>
      <Accion className="btn ghost sm" onClick={eliminar}>Eliminar este examen</Accion>
    </section>
  );
}
