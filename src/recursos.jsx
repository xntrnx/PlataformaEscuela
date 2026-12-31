import { useRef, useState } from "react";
import { supabase, q } from "./supabase";
import { Accion, Vacio, fecha } from "./ui";

export const CATEGORIAS = { libro: "Libros", hoja: "Hojas de trabajo", otro: "Otros materiales" };
const MB = 1024 * 1024;
const tam = (b) => (!b ? "" : b < MB ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / MB).toFixed(1)} MB`);

// Abre la descarga en una ventana nueva; se abre antes del await para que el navegador no la bloquee
export async function descargarRecurso(r) {
  const w = window.open("about:blank", "_blank");
  try {
    const { data, error } = await supabase.storage.from("recursos").createSignedUrl(r.archivo, 60 * 10, { download: r.nombre_archivo });
    if (error) throw new Error(error.message);
    if (w) { w.opener = null; w.location.href = data.signedUrl; } else window.location.href = data.signedUrl;
  } catch (e) { if (w) w.close(); throw e; }
}

function Pdf() {
  return (
    <svg className="pdf-icono" viewBox="0 0 32 40" aria-hidden="true">
      <path d="M3 2h18l8 8v28H3z" fill="var(--superficie)" stroke="var(--tinta-3)" strokeWidth="1.5" />
      <path d="M21 2v8h8" fill="none" stroke="var(--tinta-3)" strokeWidth="1.5" />
      <rect x="0" y="22" width="24" height="11" rx="2" fill="var(--rojo)" />
      <text x="12" y="30.5" textAnchor="middle" fontSize="8" fontWeight="700" fill="#fff" fontFamily="system-ui">PDF</text>
    </svg>
  );
}

// Lista agrupada por categoría. Con onBorrar, muestra el botón para quitar (vista del profesor).
export function ListaRecursos({ recursos, tareas = [], unidades = [], onBorrar, vacio = "Aún no hay materiales." }) {
  if (!recursos.length) return <Vacio>{vacio}</Vacio>;
  const tarea = Object.fromEntries(tareas.map((t) => [t.id, t.titulo]));
  const unidad = Object.fromEntries(unidades.map((u) => [u.id, u.titulo]));
  return Object.entries(CATEGORIAS).map(([k, nombre]) => {
    const lista = recursos.filter((r) => r.categoria === k).sort((a, b) => b.creado.localeCompare(a.creado));
    if (!lista.length) return null;
    return (
      <div key={k} className="recursos-grupo">
        <h3>{nombre}</h3>
        <ul className="recursos">
          {lista.map((r) => (
            <li key={r.id}>
              <Pdf />
              <div className="recurso-info">
                <b>{r.titulo}</b>
                {r.descripcion && <p className="soft sm">{r.descripcion}</p>}
                <p className="soft sm">{[unidad[r.unidad_id] && `Unidad: ${unidad[r.unidad_id]}`, tam(r.tamano), fecha(r.creado), r.tarea_id && tarea[r.tarea_id] ? `Para la tarea: ${tarea[r.tarea_id]}` : ""].filter(Boolean).join(" · ")}</p>
              </div>
              <span className="acciones">
                <Accion className="btn sm" onClick={() => descargarRecurso(r)}>Descargar</Accion>
                {onBorrar && <Accion className="btn ghost sm" onClick={() => onBorrar(r)}>Quitar</Accion>}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  });
}

// Sube un PDF al almacenamiento y lo registra como material del grupo (opcionalmente ligado a una tarea)
export async function publicarPdf({ grupoId, archivo, titulo, categoria = "libro", descripcion = "", tareaId = null, unidadId = null }) {
  if (!archivo) throw new Error("Elige un archivo PDF");
  const esPdf = archivo.type === "application/pdf" || /\.pdf$/i.test(archivo.name);
  if (!esPdf) throw new Error("Solo se aceptan archivos PDF");
  if (archivo.size > 50 * MB) throw new Error("El archivo pesa más de 50 MB");
  const limpioTitulo = ((titulo || "").trim() || archivo.name.replace(/\.pdf$/i, "")).slice(0, 120);
  const limpio = archivo.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "_").slice(-80);
  const ruta = `${grupoId}/${Date.now()}-${limpio}`;
  const { error } = await supabase.storage.from("recursos").upload(ruta, archivo, { contentType: "application/pdf", upsert: false });
  if (error) throw new Error(error.message);
  try {
    await q(supabase.from("recursos").insert({
      grupo_id: grupoId, titulo: limpioTitulo, categoria, descripcion: (descripcion || "").trim() || null,
      tarea_id: tareaId || null, unidad_id: unidadId || null, archivo: ruta, nombre_archivo: archivo.name.slice(0, 200), tamano: archivo.size,
    }));
  } catch (e) { await supabase.storage.from("recursos").remove([ruta]); throw e; }
}

// Formulario del profesor para subir un PDF al grupo. Con unidadId, el material queda en esa unidad.
export function SubirRecurso({ grupoId, tareas = [], unidades = [], unidadId = null, onDone }) {
  const ref = useRef(null);
  const [f, setF] = useState({ titulo: "", categoria: "libro", descripcion: "", tarea_id: "", unidad_id: "" });
  const [archivo, setArchivo] = useState(null);
  const [msg, setMsg] = useState("");

  const subir = async () => {
    setMsg("");
    await publicarPdf({ grupoId, archivo, titulo: f.titulo, categoria: f.categoria, descripcion: f.descripcion, tareaId: f.tarea_id, unidadId: unidadId || f.unidad_id });
    setF({ titulo: "", categoria: f.categoria, descripcion: "", tarea_id: "", unidad_id: f.unidad_id });
    setArchivo(null); if (ref.current) ref.current.value = "";
    setMsg("Material publicado. Los alumnos del grupo ya lo pueden descargar.");
    onDone();
  };

  return (
    <>
      <div className="form-grid">
        <label className="span2">Archivo PDF (máx. 50 MB)
          <input ref={ref} type="file" accept=".pdf,application/pdf" onChange={(e) => { setArchivo(e.target.files[0] || null); setMsg(""); }} />
        </label>
        <label>Título<input value={f.titulo} onChange={(e) => setF({ ...f, titulo: e.target.value })} placeholder={archivo ? archivo.name.replace(/\.pdf$/i, "") : "Ej. Student's Book unidad 4"} /></label>
        <label>Tipo<select value={f.categoria} onChange={(e) => setF({ ...f, categoria: e.target.value })}>
          <option value="libro">Libro</option><option value="hoja">Hoja de trabajo</option><option value="otro">Otro material</option></select></label>
        <label className="span2">Descripción (opcional)<input value={f.descripcion} onChange={(e) => setF({ ...f, descripcion: e.target.value })} placeholder="Ej. Páginas 40 a 52 para la clase del sábado" /></label>
        {!unidadId && unidades.length > 0 && (
          <label className="span2">Unidad (opcional)<select value={f.unidad_id} onChange={(e) => setF({ ...f, unidad_id: e.target.value })}>
            <option value="">Sin unidad</option>{unidades.map((u, i) => <option key={u.id} value={u.id}>{i + 1}. {u.titulo}</option>)}</select></label>
        )}
        {tareas.length > 0 && (
          <label className="span2">Relacionar con una tarea (opcional)<select value={f.tarea_id} onChange={(e) => setF({ ...f, tarea_id: e.target.value })}>
            <option value="">Ninguna</option>{tareas.map((t) => <option key={t.id} value={t.id}>{t.titulo}</option>)}</select></label>
        )}
      </div>
      <Accion onClick={subir}>Publicar material</Accion> {msg && <span className="ok">{msg}</span>}
    </>
  );
}
