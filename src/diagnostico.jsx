// Muestra el examen diagnóstico y, en clases 1 a 1, las necesidades del alumno (admin y profesor).
// Los datos llegan del formulario público: se muestran solo textos y números.
import { AREAS } from "./test-nivel";

const txt = (v) => (typeof v === "string" || typeof v === "number" ? v : "");
const lista = (v) => (Array.isArray(v) && v.length ? v.map(txt).join(", ") : "—");
const HAB = { speaking: "Hablar", listening: "Escuchar", reading: "Leer", writing: "Escribir" };
const Filas = ({ filas }) => <dl>{filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl>;

export function DiagnosticoResumen({ d }) {
  if (!d) return <p className="soft">Sin diagnóstico.</p>;
  const ex = d.examen;
  const examen = ex ? [
    ["Examen diagnóstico", `${txt(ex.nivelNombre)} (${txt(ex.banda)}) · ${txt(ex.puntaje)}/${txt(ex.total)}`],
    ...AREAS.map(([id, t]) => [t, Array.isArray(ex.areas?.[id]) ? `${txt(ex.areas[id][0])}/${txt(ex.areas[id][1])}` : ""]),
  ] : [["Nivel del test", txt(d.nivel_test) || "No hizo el test"]];
  if (!d.objetivo) return <div className="diag-resumen"><Filas filas={examen} /></div>;
  const filas = [
    ...examen,
    ["Objetivo", txt(d.objetivo)],
    ["Certificación que busca", txt(d.certificacion) || "Ninguna o sin definir"],
    ["Lo que quiere lograr", txt(d.meta)],
    ["Plazo", txt(d.plazo) + (d.evento ? ` · ${txt(d.evento)}` : "")],
    ["Dónde usará el inglés", lista(d.contextos)],
    ["Habilidades prioritarias", lista(d.habilidades)],
    ["Mayor dificultad", txt(d.dificultad)],
    ["Experiencia previa", txt(d.experiencia) + (d.noFunciono ? ` · No le funcionó: ${txt(d.noFunciono)}` : "")],
    ["Cómo aprende mejor", lista(d.estilos)],
    ["Disponibilidad", `${lista(d.dias)} · ${lista(d.franjas)} · ${txt(d.porSemana) || "?"} clase(s) por semana`],
  ];
  return (
    <div className="diag-resumen">
      <Filas filas={filas} />
      {d.autoeval && (
        <div className="autoeval">
          {Object.entries(HAB).map(([k, t]) => (
            <div key={k}><span>{t}</span><span className="puntos" aria-label={`${txt(d.autoeval[k]) || 0} de 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= (d.autoeval[k] ?? 0) ? "on" : ""} />)}</span></div>
          ))}
        </div>
      )}
      {d.muestra && <><h4>Muestra escrita</h4><blockquote>{txt(d.muestra)}</blockquote></>}
    </div>
  );
}
