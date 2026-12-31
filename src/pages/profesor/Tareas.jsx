import { useRef, useState } from "react";
import { supabase, q } from "../../supabase";
import { Accion, Badge, Vacio, fechaHora } from "../../ui";
import { publicarPdf } from "../../recursos";
import { PanelEntregas } from "../../entregas";
import { aFecha, aHora, entregaTarde, estadoPlazo, unir, useAhora } from "../../tiempo";

const TIPOS = { audio: "Audio", pdf: "PDF", cualquiera: "PDF o audio" };

// Convierte los campos del formulario (día y hora) en lo que guarda la base
function plazoDe(v, { nueva }) {
  const limite = v.fecha ? unir(v.fecha, v.hora || "23:59") : null;
  const abre = v.abreFecha ? unir(v.abreFecha, v.abreHora || "00:00") : null;
  if (limite && abre && new Date(abre) >= new Date(limite)) throw new Error("La entrega debe abrir antes de la fecha límite");
  if (nueva && limite && new Date(limite) <= new Date()) throw new Error("La fecha límite ya pasó");
  return { fecha_limite: limite, abre, permitir_tarde: limite ? v.tarde : true };
}

function CamposPlazo({ v, set }) {
  return (
    <>
      <label>Fecha límite<input type="date" value={v.fecha} onChange={(e) => set({ fecha: e.target.value })} /></label>
      <label>Hora límite<input type="time" value={v.hora} onChange={(e) => set({ hora: e.target.value })} disabled={!v.fecha} /></label>
      <label>Abre el (opcional)<input type="date" value={v.abreFecha} onChange={(e) => set({ abreFecha: e.target.value })} /></label>
      <label>Hora de apertura<input type="time" value={v.abreHora} onChange={(e) => set({ abreHora: e.target.value })} disabled={!v.abreFecha} /></label>
      <label className="span2">Después de la fecha límite
        <select value={v.tarde ? "1" : "0"} onChange={(e) => set({ tarde: e.target.value === "1" })} disabled={!v.fecha}>
          <option value="1">Aceptar entregas con retraso (se marcan como tarde)</option>
          <option value="0">Cerrar la entrega: ya no se puede subir nada</option>
        </select></label>
    </>
  );
}

const plazoInicial = (t) => ({
  fecha: aFecha(t?.fecha_limite), hora: t?.fecha_limite ? aHora(t.fecha_limite) : "23:59",
  abreFecha: aFecha(t?.abre), abreHora: t?.abre ? aHora(t.abre) : "00:00", tarde: t ? t.permitir_tarde !== false : true,
});

function CampoUnidad({ unidades, valor, onChange }) {
  if (!unidades.length) return null;
  return (
    <label className="span2">Unidad (opcional)<select value={valor} onChange={(e) => onChange(e.target.value)}>
      <option value="">Sin unidad</option>{unidades.map((u, i) => <option key={u.id} value={u.id}>{i + 1}. {u.titulo}</option>)}</select></label>
  );
}

// Pestaña Tareas: aquí el profesor asigna (con su plazo y material) y califica las entregas, sin cambiar de pantalla
export function Tareas({ g, alumnos, unidades = [], unidadInicial = "", onCambio }) {
  const ahora = useAhora(60000);
  const ref = useRef(null);
  const [f, setF] = useState({ titulo: "", instrucciones: "", tipo: "audio", puntos: 10, unidad_id: unidadInicial, ...plazoInicial(null) });
  const [archivo, setArchivo] = useState(null);
  const [ok, setOk] = useState("");
  const [abierta, setAbierta] = useState(null); // { id, panel: "entregas" | "plazo" }
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setOk(""); };

  const crear = async () => {
    setOk("");
    if (!f.titulo.trim()) throw new Error("Ponle un título a la tarea");
    const puntos = Math.round(+f.puntos);
    if (!(puntos >= 1 && puntos <= 1000)) throw new Error("Los puntos van de 1 a 1000");
    const plazo = plazoDe(f, { nueva: true });
    const [t] = await q(supabase.from("tareas").insert({
      grupo_id: g.id, unidad_id: f.unidad_id || null, titulo: f.titulo.trim(), instrucciones: f.instrucciones.trim() || null, tipo: f.tipo, puntos, ...plazo,
    }).select("id"));
    let aviso = "";
    if (archivo) {
      try { await publicarPdf({ grupoId: g.id, archivo, titulo: f.titulo, categoria: "hoja", tareaId: t.id, unidadId: f.unidad_id }); }
      catch (e) { aviso = ` La tarea quedó asignada, pero el PDF no se pudo subir: ${e.message}`; }
    }
    setF({ ...f, titulo: "", instrucciones: "", ...plazoInicial(null) });
    setArchivo(null); if (ref.current) ref.current.value = "";
    setOk("Tarea asignada al grupo." + aviso);
    onCambio();
  };

  const tareas = [...g.tareas].sort((a, b) => (b.creado || "").localeCompare(a.creado || ""));
  const toggle = (id, panel) => setAbierta(abierta?.id === id && abierta.panel === panel ? null : { id, panel });

  return (
    <>
      <section className="card">
        <h2>Asignar tarea</h2>
        <div className="form-grid">
          <label className="span2">Título<input value={f.titulo} onChange={set("titulo")} placeholder="Ej. Graba tu presentación personal" /></label>
          <label className="span2">Instrucciones<textarea rows={3} value={f.instrucciones} onChange={set("instrucciones")} /></label>
          <CampoUnidad unidades={unidades} valor={f.unidad_id} onChange={(v) => setF({ ...f, unidad_id: v })} />
          <label>Qué entregan<select value={f.tipo} onChange={set("tipo")}><option value="audio">Audio (Bookaroo u otro)</option><option value="pdf">PDF</option><option value="cualquiera">PDF o audio</option></select></label>
          <label>Puntos<input type="number" min={1} max={1000} value={f.puntos} onChange={set("puntos")} /></label>
          <CamposPlazo v={f} set={(c) => { setF({ ...f, ...c }); setOk(""); }} />
          <label className="span2">PDF de la tarea (opcional, máx. 50 MB)
            <input ref={ref} type="file" accept=".pdf,application/pdf" onChange={(e) => { setArchivo(e.target.files[0] || null); setOk(""); }} /></label>
        </div>
        <Accion onClick={crear}>Asignar al grupo</Accion> {ok && <span className="ok">{ok}</span>}
      </section>

      <section className="card">
        <h2>Tareas del grupo</h2>
        {!tareas.length ? <Vacio>Aún no hay tareas.</Vacio> : (
          <ul className="lista">{tareas.map((t) => (
            <TareaFila key={t.id} t={t} total={alumnos.length} alumnos={alumnos} ahora={ahora} g={g} unidades={unidades}
              panel={abierta?.id === t.id ? abierta.panel : null} onToggle={(p) => toggle(t.id, p)} onCambio={onCambio} />
          ))}</ul>
        )}
      </section>
    </>
  );
}

function TareaFila({ t, total, alumnos, ahora, g, unidades, panel, onToggle, onCambio }) {
  const plazo = estadoPlazo(t, ahora);
  const pend = t.entregas.filter((e) => e.calificacion == null).length;
  const tardias = t.entregas.filter((e) => entregaTarde(t, e)).length;

  const quitar = async () => {
    if (!window.confirm(`¿Quitar la tarea "${t.titulo}"? Se borran también las ${t.entregas.length} entregas y sus calificaciones.`)) return;
    const archivos = t.entregas.map((e) => e.archivo);
    await q(supabase.from("tareas").delete().eq("id", t.id));
    if (archivos.length) await supabase.storage.from("entregas").remove(archivos);
    onCambio();
  };

  return (
    <li className="tarea">
      <div className="tarea-top">
        <div>
          <b>{t.titulo}</b>
          <p className="soft sm">
            {unidades.find((u) => u.id === t.unidad_id)?.titulo && `${unidades.find((u) => u.id === t.unidad_id).titulo} · `}{TIPOS[t.tipo]} · {t.puntos} pts · {t.fecha_limite ? `Límite ${fechaHora(t.fecha_limite)}` : "Sin fecha límite"}
            {t.fecha_limite && (t.permitir_tarde === false ? " · no se aceptan entregas tarde" : "")}
          </p>
        </div>
        <Badge tono={plazo.tono}>{plazo.texto}</Badge>
      </div>
      <p className="sm" style={{ margin: "6px 0" }}>
        Entregaron <b>{t.entregas.length} / {total}</b>
        {pend ? <> · <Badge tono="ambar">{pend} por calificar</Badge></> : t.entregas.length ? <> · <Badge tono="verde">Todo calificado</Badge></> : null}
        {tardias > 0 && <span className="soft"> · {tardias} con retraso</span>}
      </p>
      <div className="acciones">
        <button className={"btn sm" + (panel === "entregas" ? "" : " ok")} aria-expanded={panel === "entregas"} onClick={() => onToggle("entregas")}>
          {panel === "entregas" ? "Cerrar entregas" : "Ver y calificar entregas"}</button>
        <button className="btn ghost sm" aria-expanded={panel === "plazo"} onClick={() => onToggle("plazo")}>{panel === "plazo" ? "Cerrar" : "Plazo y detalles"}</button>
        <Accion className="btn ghost sm" onClick={quitar}>Quitar</Accion>
      </div>
      {panel === "entregas" && <div className="editar"><PanelEntregas tarea={t} alumnos={alumnos} onCambio={onCambio} /></div>}
      {panel === "plazo" && <EditarTarea t={t} unidades={unidades} onCambio={onCambio} />}
    </li>
  );
}

function EditarTarea({ t, unidades, onCambio }) {
  const [v, setV] = useState({ titulo: t.titulo, instrucciones: t.instrucciones || "", unidad_id: t.unidad_id || "", ...plazoInicial(t) });
  const [ok, setOk] = useState("");
  const guardar = async () => {
    setOk("");
    if (!v.titulo.trim()) throw new Error("El título no puede quedar vacío");
    await q(supabase.from("tareas").update({ titulo: v.titulo.trim(), instrucciones: v.instrucciones.trim() || null, unidad_id: v.unidad_id || null, ...plazoDe(v, { nueva: false }) }).eq("id", t.id));
    setOk("Guardado. Los alumnos ya ven el nuevo plazo.");
    onCambio();
  };
  return (
    <div className="editar">
      <div className="form-grid">
        <label className="span2">Título<input value={v.titulo} onChange={(e) => setV({ ...v, titulo: e.target.value })} /></label>
        <label className="span2">Instrucciones<textarea rows={3} value={v.instrucciones} onChange={(e) => setV({ ...v, instrucciones: e.target.value })} /></label>
        <CampoUnidad unidades={unidades} valor={v.unidad_id} onChange={(x) => { setV({ ...v, unidad_id: x }); setOk(""); }} />
        <CamposPlazo v={v} set={(c) => { setV({ ...v, ...c }); setOk(""); }} />
      </div>
      <p className="soft sm">Para dar más tiempo, cambia la fecha o la hora límite. Quien ya entregó no se ve afectado.</p>
      <Accion onClick={guardar}>Guardar cambios</Accion> {ok && <span className="ok">{ok}</span>}
    </div>
  );
}
