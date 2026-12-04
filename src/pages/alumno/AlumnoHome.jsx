import { useRef, useState } from "react";
import { supabase, q, urlArchivo } from "../../supabase";
import { useAuth } from "../../auth";
import { Link } from "react-router-dom";
import { useLoad, Progress, Cargando, Fallo, Vacio, Badge, Accion, fecha, dinero, pct, uno } from "../../ui";
import { descargarRecurso } from "../../recursos";

const MB = 1024 * 1024;
const TIPOS_EXT = { pdf: "application/pdf", mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", wav: "audio/wav", ogg: "audio/ogg", webm: "audio/webm" };
const ACCEPT = { pdf: ".pdf,application/pdf", audio: "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.webm", cualquiera: ".pdf,application/pdf,audio/*,.mp3,.m4a,.aac,.wav,.ogg,.webm" };

async function cargar(uid) {
  const mias = await q(supabase.from("grupo_alumnos").select("grupo_id").eq("alumno_id", uid));
  const ids = mias.map((m) => m.grupo_id);
  if (!ids.length) return { grupos: [], tareas: [], examenes: [], pagos: await pagosDe(uid) };
  const [grupos, tareas, examenes, pagos] = await Promise.all([
    q(supabase.from("grupos")
      .select("id, nombre, activo, tipo, planes_particulares(clases_contratadas, clases_impartidas, estrategia), curso:cursos(nombre, unidades(id, orden, titulo)), profesor:perfiles!grupos_profesor_id_fkey(nombre), unidades_completadas(unidad_id)")
      .in("id", ids).order("creado")),
    q(supabase.from("tareas").select("id, grupo_id, titulo, instrucciones, tipo, fecha_limite, puntos, entregas(id, archivo, nombre_archivo, enviado, calificacion, comentario), recursos(id, titulo, archivo, nombre_archivo)")
      .in("grupo_id", ids).order("fecha_limite", { ascending: true, nullsFirst: false })),
    q(supabase.from("examenes").select("id, grupo_id, titulo, fecha, puntos, calificaciones_examen(puntaje, comentario)")
      .in("grupo_id", ids).order("fecha")),
    pagosDe(uid),
  ]);
  return { grupos, tareas, examenes, pagos };
}
const pagosDe = (uid) => q(supabase.from("pagos").select("id, concepto, monto, fecha_limite, pagado").eq("alumno_id", uid).order("fecha_limite"));

export default function AlumnoHome() {
  const { perfil } = useAuth();
  const { data, error, loading, reload } = useLoad(() => cargar(perfil.id), [perfil.id]);
  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;

  const pendientes = data.pagos.filter((p) => !p.pagado);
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
        <Link to="/alumno/materiales" className="cifra tarjeta"><small>Materiales</small><b>Ver libros →</b></Link>
        <div className={"cifra" + (pendientes.length ? " alerta" : "")}><small>Pagos pendientes</small><b>{pendientes.length}</b></div>
      </div>
      {!data.grupos.length && <Vacio>Todavía no estás inscrito en ningún grupo. Si ya pagaste, avisa a la escuela.</Vacio>}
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

function Curso({ g, uid, tareas, examenes, onCambio }) {
  const unidades = [...(g.curso?.unidades || [])].sort((a, b) => a.orden - b.orden);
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
          <Progress value={pct(plan.clases_impartidas, plan.clases_contratadas)} label="Clases tomadas" />
          <p className="soft sm">{plan.clases_impartidas} de {plan.clases_contratadas} clases tomadas · te quedan {plan.clases_contratadas - plan.clases_impartidas}</p>
          <h3>Tu estrategia personalizada</h3>
          {plan.estrategia ? <p className="instr">{plan.estrategia}</p> : <p className="soft">Tu profesor está diseñando tu estrategia con base en tu diagnóstico. La verás aquí muy pronto.</p>}
        </>) : null;
      })() : (<>
        <Progress value={avance} label={"Progreso de " + (g.curso?.nombre || "curso")} />
        <p className="soft sm">{unidades.length ? (siguiente ? `Vas en: ${siguiente.titulo}` : "Completaste todas las unidades") : "El curso aún no tiene unidades."}</p>
      </>)}

      <h3>Tareas</h3>
      {!tareas.length ? <Vacio>Sin tareas por ahora.</Vacio> : (
        <ul className="lista">{tareas.map((t) => <TareaAlumno key={t.id} t={t} grupoId={g.id} uid={uid} onCambio={onCambio} />)}</ul>
      )}

      <h3>Calificaciones</h3>
      {!notas.length ? <Vacio>Aún no tienes calificaciones en este curso.</Vacio> : (
        <table className="stack"><thead><tr><th>Actividad</th><th>Tipo</th><th className="n">Calificación</th><th>Comentario</th></tr></thead>
          <tbody>{notas.map((x) => <tr key={x.k}><td>{x.n}</td><td>{x.tipo}</td><td className="n">{x.v} / {x.max}</td><td>{x.c || ""}</td></tr>)}</tbody></table>
      )}
    </section>
  );
}

function TareaAlumno({ t, grupoId, uid, onCambio }) {
  const e = t.entregas[0];
  const vence = t.fecha_limite && new Date(t.fecha_limite) < new Date();
  let estado = <Badge tono={vence ? "rojo" : "ambar"}>{vence ? "Vencida" : "Pendiente"}</Badge>;
  if (e && e.calificacion == null) estado = <Badge tono="azul">Entregada</Badge>;
  if (e && e.calificacion != null) estado = <Badge tono="verde">{e.calificacion} / {t.puntos}</Badge>;
  return (
    <li className="tarea">
      <div className="tarea-top">
        <div><b>{t.titulo}</b><p className="soft sm">{t.fecha_limite ? "Entrega: " + fecha(t.fecha_limite) : "Sin fecha límite"} · {t.tipo === "pdf" ? "PDF" : t.tipo === "audio" ? "Audio" : "PDF o audio"}</p></div>
        {estado}
      </div>
      {t.instrucciones && <p className="instr">{t.instrucciones}</p>}
      {t.recursos?.length > 0 && (
        <p className="sm material">Material: {t.recursos.map((r, i) => <span key={r.id}>{i > 0 && " · "}<Accion className="link" onClick={() => descargarRecurso(r)}>{r.titulo} (PDF)</Accion></span>)}</p>
      )}
      {e && <p className="sm">Tu entrega: <VerArchivo ruta={e.archivo} nombre={e.nombre_archivo} /> · {fecha(e.enviado)}</p>}
      {e?.comentario && <p className="comentario">“{e.comentario}”</p>}
      {(!e || e.calificacion == null) && <Subir t={t} grupoId={grupoId} uid={uid} previa={e} onDone={onCambio} />}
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
