import { useRef, useState } from "react";
import { supabase, q, urlArchivo } from "../../supabase";
import { useAuth } from "../../auth";
import { waLink } from "../../escuela";
import { Link } from "react-router-dom";
import { useLoad, Progress, Cargando, Fallo, Vacio, Badge, Accion, fecha, fechaHora, dinero, pct, uno } from "../../ui";
import { descargarRecurso } from "../../recursos";
import { diaHora, entregaTarde, estadoClase, estadoPlazo, falta, soloHora, useAhora } from "../../tiempo";

const MB = 1024 * 1024;
const TIPOS_EXT = { pdf: "application/pdf", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", webm: "audio/webm" };
const ACCEPT = { pdf: ".pdf,application/pdf", audio: "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.webm", cualquiera: ".pdf,application/pdf,audio/*,.mp3,.m4a,.aac,.wav,.ogg,.webm" };

async function cargar(uid) {
  const mias = await q(supabase.from("grupo_alumnos").select("grupo_id").eq("alumno_id", uid));
  const ids = mias.map((m) => m.grupo_id);
  if (!ids.length) return { grupos: [], tareas: [], examenes: [], clases: [], pagos: await pagosDe(uid) };
  const desde = new Date(Date.now() - 6 * 3600e3).toISOString(); // clases que empezaron hace poco todavía pueden estar en curso
  const [grupos, tareas, examenes, clases, pagos] = await Promise.all([
    q(supabase.from("grupos")
      .select("id, nombre, activo, tipo, planes_particulares(clases_contratadas, clases_impartidas, estrategia), curso:cursos(nombre), profesor:perfiles!grupos_profesor_id_fkey(nombre), unidades!unidades_grupo_id_fkey(id, orden, titulo, descripcion), recursos(id, unidad_id, titulo, archivo, nombre_archivo), unidades_completadas(unidad_id)")
      .in("id", ids).order("creado")),
    q(supabase.from("tareas").select("id, grupo_id, unidad_id, titulo, instrucciones, tipo, abre, fecha_limite, permitir_tarde, puntos, entregas(id, archivo, nombre_archivo, enviado, calificacion, comentario), recursos(id, titulo, archivo, nombre_archivo)")
      .in("grupo_id", ids).order("fecha_limite", { ascending: true, nullsFirst: false })),
    q(supabase.from("examenes").select("id, grupo_id, titulo, fecha, puntos, automatico, publicado, cierra, calificaciones_examen(puntaje, comentario), examen_preguntas(id), examen_intentos(id)")
      .in("grupo_id", ids).order("fecha")),
    q(supabase.from("clases_online").select("id, grupo_id, inicia, duracion_min, tema, enlace, notas, estado")
      .in("grupo_id", ids).gte("inicia", desde).order("inicia")),
    pagosDe(uid),
  ]);
  return { grupos, tareas, examenes, clases, pagos };
}
const pagosDe = (uid) => q(supabase.from("pagos").select("id, concepto, monto, fecha_limite, pagado").eq("alumno_id", uid).order("fecha_limite"));

export default function AlumnoHome() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.id), [perfil.id]);
  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const pendientes = data.pagos.filter((p) => !p.pagado);
  const hechas = data.tareas.filter((t) => t.entregas.length).length;
  return (
    <>
      <header className="encabezado">
        <p className="eyebrow">Mis cursos</p>
        <h1>Hola, {perfil.nombre.split(" ")[0]}</h1>
        <p className="soft">Aquí ves tu avance, tus tareas pendientes y tus calificaciones.</p>
      </header>
      <div className="cifras">
        <div className="cifra"><small>Cursos activos</small><b>{data.grupos.filter((g) => g.activo).length}</b></div>
        <div className="cifra"><small>Tareas por entregar</small><b>{data.tareas.filter((t) => !t.entregas.length).length}</b></div>
        <div className="cifra"><small>Entregas hechas</small><b>{hechas} de {data.tareas.length}</b></div>
        <Link to="/alumno/materiales" className="cifra tarjeta"><small>Materiales</small><b>Ver libros →</b></Link>
        <div className={"cifra" + (pendientes.length ? " alerta" : "")}><small>Pagos pendientes</small><b>{pendientes.length}</b></div>
      </div>
      {!data.grupos.length && <Vacio>Todavía no estás inscrito en ningún grupo. Si ya pagaste, avisa a la escuela.</Vacio>}
      {data.grupos.length > 0 && <Anuncios data={data} />}
      {data.grupos.map((g) => (
        <Curso key={g.id} g={g} uid={perfil.id}
          tareas={data.tareas.filter((t) => t.grupo_id === g.id)}
          examenes={data.examenes.filter((e) => e.grupo_id === g.id)}
          onCambio={reload} />
      ))}
      {pendientes.length > 0 && (
        <section className="card">
          <h2>Pagos pendientes</h2>
          <table className="stack"><thead><tr><th>Concepto</th><th>Vence</th><th className="n">Monto</th></tr></thead>
            <tbody>{pendientes.map((p) => (
              <tr key={p.id}><td>{p.concepto}</td><td>{fecha(p.fecha_limite)}{vencido(p) && <> <Badge tono="rojo">Vencido</Badge></>}</td><td className="n">{dinero(p.monto)}</td></tr>
            ))}</tbody></table>
        </section>
      )}
    </>
  );
}
const vencido = (p) => !p.pagado && p.fecha_limite && p.fecha_limite < new Date().toISOString().slice(0, 10);

// Anuncios: cuándo conectarse a la clase en línea y qué fechas límite vienen
function Anuncios({ data }) {
  const ahora = useAhora(30000);
  const curso = Object.fromEntries(data.grupos.map((g) => [g.id, g.curso?.nombre || g.nombre]));

  const clases = data.clases.filter((c) => estadoClase(c, ahora) !== "terminada").slice(0, 6);
  const fechas = [];
  for (const t of data.tareas) {
    if (t.entregas.length) continue;
    const p = estadoPlazo(t, ahora);
    if (p.k === "cerrada" || p.k === "libre") continue;
    fechas.push({ k: "t" + t.id, cuando: new Date(p.k === "aun_no" ? t.abre : t.fecha_limite), titulo: t.titulo, curso: curso[t.grupo_id], plazo: p, tipo: "Tarea" });
  }
  for (const e of data.examenes) {
    if (!e.automatico || !e.publicado || !e.examen_preguntas.length || e.examen_intentos.length) continue;
    if (e.cierra && new Date(e.cierra) < ahora) continue;
    const urgente = e.cierra && new Date(e.cierra) - ahora < 24 * 36e5;
    fechas.push({ k: "e" + e.id, cuando: new Date(e.cierra || ahora), titulo: e.titulo, curso: curso[e.grupo_id], tipo: "Examen", examenId: e.id,
      plazo: { texto: e.cierra ? `Cierra ${falta(e.cierra, ahora)}` : "Disponible para presentar", tono: urgente ? "rojo" : "verde" } });
  }
  fechas.sort((a, b) => a.cuando - b.cuando);

  return (
    <section className="card anuncios" aria-labelledby="anuncios-t">
      <h2 id="anuncios-t">Anuncios</h2>
      <h3>Clases en línea</h3>
      {!clases.length ? <Vacio>Tu profesor todavía no ha agendado clases en línea.</Vacio> : (
        <ul className="lista">{clases.map((c) => {
          const est = estadoClase(c, ahora);
          const activa = est === "en_curso" || est === "por_empezar";
          return (
            <li key={c.id} className={"anuncio" + (activa ? " activa" : "") + (est === "cancelada" ? " cancelada" : "")}>
              <div className="tarea-top">
                <div>
                  <b>{diaHora(c.inicia)}</b> <span className="soft sm">· {soloHora(c.inicia)}–{soloHora(new Date(new Date(c.inicia).getTime() + c.duracion_min * 60000))}</span>
                  <p className="sm" style={{ margin: "2px 0 0" }}>{curso[c.grupo_id]}{c.tema ? ` · ${c.tema}` : ""}</p>
                  {c.notas && <p className="soft sm" style={{ margin: "2px 0 0" }}>{c.notas}</p>}
                </div>
                {est === "cancelada" ? <Badge tono="gris">Cancelada</Badge>
                  : est === "en_curso" ? <Badge tono="verde">En curso</Badge>
                  : est === "por_empezar" ? <Badge tono="ambar">Empieza {falta(c.inicia, ahora)}</Badge>
                  : <Badge tono="gris">{falta(c.inicia, ahora)}</Badge>}
              </div>
              {est !== "cancelada" && (
                <p style={{ margin: "10px 0 0" }}>
                  <a className={"btn sm" + (activa ? "" : " ghost")} href={c.enlace} target="_blank" rel="noopener noreferrer">
                    {activa ? "Conectarme a la clase ahora" : "Enlace de la clase"}</a>
                  {!activa && <span className="soft sm"> El enlace se activa unos minutos antes de la hora.</span>}
                </p>
              )}
            </li>
          );
        })}</ul>
      )}

      <h3>Fechas límite</h3>
      {!fechas.length ? <Vacio>No tienes entregas ni exámenes pendientes con fecha.</Vacio> : (
        <ul className="lista">{fechas.slice(0, 8).map((f) => (
          <li key={f.k} className={"anuncio" + (f.plazo.tono === "rojo" ? " urgente" : "")}>
            <div className="tarea-top">
              <div>
                <b>{f.titulo}</b> <Badge tono="gris">{f.tipo}</Badge>
                <p className="soft sm">{f.curso}{f.tipo === "Tarea" && f.plazo.k !== "aun_no" ? ` · límite ${fechaHora(f.cuando)}` : ""}</p>
              </div>
              <Badge tono={f.plazo.tono}>{f.plazo.texto}</Badge>
            </div>
            {f.examenId && <p style={{ margin: "8px 0 0" }}><Link className="btn sm" to={`/alumno/examen/${f.examenId}`}>Presentar examen</Link></p>}
          </li>
        ))}</ul>
      )}
    </section>
  );
}

function Curso({ g, uid, tareas, examenes, onCambio }) {
  const unidades = [...(g.unidades || [])].sort((a, b) => a.orden - b.orden);
  const hechas = new Set(g.unidades_completadas.map((u) => u.unidad_id));
  const avance = pct(unidades.filter((u) => hechas.has(u.id)).length, unidades.length);
  const siguiente = unidades.find((u) => !hechas.has(u.id));

  const notas = [
    ...tareas.filter((t) => t.entregas[0]?.calificacion != null).map((t) => ({ k: "t" + t.id, n: t.titulo, tipo: "Tarea", v: +t.entregas[0].calificacion, max: t.puntos, c: t.entregas[0].comentario })),
    ...examenes.filter((e) => e.calificaciones_examen[0]).map((e) => ({ k: "e" + e.id, n: e.titulo, tipo: "Examen", v: +e.calificaciones_examen[0].puntaje, max: e.puntos, c: e.calificaciones_examen[0].comentario })),
  ];
  const promedio = notas.length ? (notas.reduce((s, x) => s + (x.v / x.max) * 10, 0) / notas.length).toFixed(1) : null;

  return (
    <section className="card curso">
      <div className="curso-head">
        <div><h2>{g.curso?.nombre}</h2><p className="soft">{g.nombre}{g.profesor ? " · " + g.profesor.nombre : ""}</p></div>
        {promedio && <div className="promedio"><b>{promedio}</b><small>promedio</small></div>}
      </div>
      {g.tipo === "particular" ? (() => {
        const plan = uno(g.planes_particulares);
        return plan ? (<>
          {plan.clases_contratadas > 0 ? <>
            <Progress value={pct(plan.clases_impartidas, plan.clases_contratadas)} label="Clases tomadas" />
            <p className="soft sm">{plan.clases_impartidas} de {plan.clases_contratadas} clases tomadas · te quedan {plan.clases_contratadas - plan.clases_impartidas}</p>
          </> : <p className="soft">Falta acordar contigo tus clases y el precio. <a href={waLink("Hola, me registré en clases 1 a 1 y quiero acordar mi plan.")} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp</a></p>}
          <h3>Tu estrategia personalizada</h3>
          {plan.estrategia ? <p className="instr">{plan.estrategia}</p> : <p className="soft">Tu profesor está diseñando tu estrategia con base en tu diagnóstico. La verás aquí muy pronto.</p>}
        </>) : null;
      })() : (<>
        <Progress value={avance} label={"Progreso de " + (g.curso?.nombre || "curso")} />
        <p className="soft sm">{unidades.length ? (siguiente ? `Vas en: ${siguiente.titulo}` : "Completaste todas las unidades") : "Tu profesor todavía no ha publicado las unidades."}</p>
      </>)}

      {unidades.length > 0 && (<>
        <h3>Unidades</h3>
        <ul className="lista">{unidades.map((u, i) => <UnidadAlumno key={u.id} u={u} n={i + 1} hecha={hechas.has(u.id)} actual={u.id === siguiente?.id}
          recursos={g.recursos.filter((r) => r.unidad_id === u.id)} tareas={tareas.filter((t) => t.unidad_id === u.id)} />)}</ul>
      </>)}

      <Avance tareas={tareas} />

      <h3>Tareas</h3>
      {!tareas.length ? <Vacio>Sin tareas por ahora.</Vacio> : (
        <ul className="lista">{tareas.map((t) => <TareaAlumno key={t.id} t={t} grupoId={g.id} uid={uid} onCambio={onCambio} />)}</ul>
      )}

      {examenes.some((e) => e.automatico && e.publicado && e.examen_preguntas.length) && (<>
        <h3>Exámenes en línea</h3>
        <ul className="lista">{examenes.filter((e) => e.automatico && e.publicado && e.examen_preguntas.length).map((e) => <ExamenAlumno key={e.id} e={e} />)}</ul>
      </>)}

      <h3>Calificaciones</h3>
      {!notas.length ? <Vacio>Aún no tienes calificaciones en este curso.</Vacio> : (
        <table className="stack"><thead><tr><th>Actividad</th><th>Tipo</th><th className="n">Calificación</th><th>Comentario</th></tr></thead>
          <tbody>{notas.map((x) => <tr key={x.k}><td>{x.n}</td><td>{x.tipo}</td><td className="n">{x.v} / {x.max}</td><td>{x.c || ""}</td></tr>)}</tbody></table>
      )}
    </section>
  );
}

function UnidadAlumno({ u, n, hecha, actual, recursos, tareas }) {
  return (
    <li className="tarea unidad">
      <details open={actual}>
        <summary><b>{n}. {u.titulo}</b> {hecha ? <Badge tono="verde">Terminada</Badge> : actual ? <Badge tono="azul">En curso</Badge> : null}</summary>
        {u.descripcion && <p className="instr">{u.descripcion}</p>}
        {recursos.length > 0
          ? <p className="sm material">Material: {recursos.map((r, i) => <span key={r.id}>{i > 0 && " · "}<Accion className="link" onClick={() => descargarRecurso(r)}>{r.titulo} (PDF)</Accion></span>)}</p>
          : <p className="soft sm">Sin material todavía.</p>}
        {tareas.length > 0 && <p className="sm">Tareas: {tareas.map((t) => t.titulo).join(" · ")}</p>}
      </details>
    </li>
  );
}

// Resumen de lo que lleva entregado en el curso
function Avance({ tareas }) {
  const ahora = useAhora(60000);
  if (!tareas.length) return null;
  const entregadas = tareas.filter((t) => t.entregas.length);
  const calificadas = entregadas.filter((t) => t.entregas[0].calificacion != null).length;
  const sinEntregar = tareas.filter((t) => !t.entregas.length);
  const vencidas = sinEntregar.filter((t) => ["cerrada", "tarde"].includes(estadoPlazo(t, ahora).k)).length;
  const porEntregar = sinEntregar.length - vencidas;
  return (
    <div className="avance-entregas">
      <h3>Avance de tus entregas</h3>
      <Progress value={pct(entregadas.length, tareas.length)} label="Tareas entregadas" />
      <p className="soft sm">
        {entregadas.length} de {tareas.length} entregadas · {calificadas} calificadas
        {porEntregar > 0 && ` · ${porEntregar} por entregar`}
        {vencidas > 0 && <span className="vencidas"> · {vencidas} vencida{vencidas > 1 ? "s" : ""} sin entregar</span>}
      </p>
    </div>
  );
}

function ExamenAlumno({ e }) {
  const ahora = useAhora(60000);
  const presentado = e.examen_intentos.length > 0;
  const cierra = e.cierra ? new Date(e.cierra) : null;
  const cerrado = !presentado && cierra && cierra < ahora;
  const nota = e.calificaciones_examen[0];
  return (
    <li className="tarea">
      <div className="tarea-top">
        <div><b>{e.titulo}</b><p className="soft sm">{e.examen_preguntas.length} preguntas · {e.puntos} puntos{cierra ? ` · cierra ${fechaHora(e.cierra)}` : ""}</p></div>
        {presentado ? <Badge tono="verde">{nota ? `${nota.puntaje} / ${e.puntos}` : "Presentado"}</Badge>
          : cerrado ? <Badge tono="rojo">Cerrado</Badge> : <Badge tono="ambar">Pendiente</Badge>}
      </div>
      <p style={{ margin: "8px 0 0" }}>
        {presentado ? <Link className="btn ghost sm" to={`/alumno/examen/${e.id}`}>Ver mi resultado</Link>
          : !cerrado && <Link className="btn sm" to={`/alumno/examen/${e.id}`}>Presentar examen</Link>}
      </p>
    </li>
  );
}

function TareaAlumno({ t, grupoId, uid, onCambio }) {
  const ahora = useAhora(30000);
  const e = t.entregas[0];
  const plazo = estadoPlazo(t, ahora);
  const tarde = entregaTarde(t, e);
  let estado = <Badge tono={plazo.k === "cerrada" || plazo.k === "tarde" ? "rojo" : "ambar"}>{plazo.k === "cerrada" || plazo.k === "tarde" ? "Vencida" : plazo.k === "aun_no" ? "Aún no abre" : "Pendiente"}</Badge>;
  if (e && e.calificacion == null) estado = <Badge tono="azul">Entregada</Badge>;
  if (e && e.calificacion != null) estado = <Badge tono="verde">{e.calificacion} / {t.puntos}</Badge>;
  const tipo = t.tipo === "pdf" ? "PDF" : t.tipo === "audio" ? "Audio" : "PDF o audio";
  return (
    <li className="tarea">
      <div className="tarea-top">
        <div><b>{t.titulo}</b>
          <p className="soft sm">{t.fecha_limite ? "Límite: " + fechaHora(t.fecha_limite) : "Sin fecha límite"} · {tipo}</p></div>
        {estado}
      </div>
      {!e && plazo.k !== "libre" && (
        <p className={"plazo-linea " + plazo.tono}>
          {plazo.k === "aun_no" ? `La entrega abre ${diaHora(t.abre)}`
            : plazo.k === "cerrada" ? "El plazo ya cerró: ya no se aceptan entregas. Habla con tu profesor."
            : plazo.k === "tarde" ? "El plazo ya pasó, pero tu profesor todavía acepta entregas con retraso."
            : <>{plazo.texto}.{!t.permitir_tarde && " Después no se aceptan entregas."}</>}
        </p>
      )}
      {t.instrucciones && <p className="instr">{t.instrucciones}</p>}
      {t.recursos?.length > 0 && (
        <p className="sm material">Material: {t.recursos.map((r, i) => <span key={r.id}>{i > 0 && " · "}<Accion className="link" onClick={() => descargarRecurso(r)}>{r.titulo} (PDF)</Accion></span>)}</p>
      )}
      {e && <p className="sm">Tu entrega: <VerArchivo ruta={e.archivo} nombre={e.nombre_archivo} /> · {fechaHora(e.enviado)}{tarde && <> <Badge tono="ambar">Con retraso</Badge></>}</p>}
      {e?.comentario && <p className="comentario">“{e.comentario}”</p>}
      {(!e || e.calificacion == null) && plazo.acepta && <Subir t={t} grupoId={grupoId} uid={uid} previa={e} onDone={onCambio} />}
      {e && e.calificacion == null && !plazo.acepta && <p className="soft sm">Ya no se puede reemplazar tu archivo porque el plazo cerró.</p>}
    </li>
  );
}

export function VerArchivo({ ruta, nombre }) {
  const [err, setErr] = useState("");
  return (
    <>
      <button className="link" onClick={async () => {
        // abrir la ventana antes del await evita que el navegador la bloquee
        const w = window.open("about:blank", "_blank");
        try { const u = await urlArchivo(ruta); if (w) { w.opener = null; w.location.href = u; } else window.location.href = u; }
        catch (x) { if (w) w.close(); setErr(x.message); }
      }}>{nombre}</button>
      {err && <span className="error inline">{err}</span>}
    </>
  );
}

function Subir({ t, grupoId, uid, previa, onDone }) {
  const ref = useRef(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function subir(f) {
    setMsg("");
    const ext = (f.name.split(".").pop() || "").toLowerCase();
    const tipo = f.type || TIPOS_EXT[ext] || "";
    const esPdf = tipo === "application/pdf";
    const esAudio = tipo.startsWith("audio/");
    if (t.tipo === "pdf" && !esPdf) return setMsg("Esta tarea pide un PDF.");
    if (t.tipo === "audio" && !esAudio) return setMsg("Esta tarea pide un audio (mp3, m4a, wav…).");
    if (!esPdf && !esAudio) return setMsg("Solo se aceptan PDF o audio.");
    if (f.size > 25 * MB) return setMsg("El archivo pesa más de 25 MB.");
    setBusy(true);
    try {
      const limpio = f.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").slice(-80);
      const ruta = `${grupoId}/${t.id}/${uid}/${Date.now()}-${limpio}`;
      const { error } = await supabase.storage.from("entregas").upload(ruta, f, { contentType: tipo, upsert: false });
      if (error) throw new Error(error.message);
      await q(supabase.from("entregas").upsert({ tarea_id: t.id, alumno_id: uid, archivo: ruta, nombre_archivo: f.name.slice(0, 200) }, { onConflict: "tarea_id,alumno_id" }));
      if (previa?.archivo && previa.archivo !== ruta) supabase.storage.from("entregas").remove([previa.archivo]);
      onDone();
    } catch (x) { setMsg("No se pudo subir: " + x.message); }
    finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  }

  return (
    <div className="subir">
      <input ref={ref} type="file" accept={ACCEPT[t.tipo]} id={"f" + t.id} className="oculto" onChange={(e) => e.target.files[0] && subir(e.target.files[0])} />
      <label htmlFor={"f" + t.id} className={"btn " + (previa ? "ghost" : "")} aria-disabled={busy}>{busy ? "Subiendo…" : previa ? "Reemplazar archivo" : "Subir evidencia"}</label>
      {t.tipo !== "pdf" && <span className="soft sm">Si grabaste en Bookaroo, exporta el audio y súbelo aquí.</span>}
      {msg && <p className="error">{msg}</p>}
    </div>
  );
}
