// Muestra las respuestas del diagnóstico de clases 1 a 1 de forma legible (admin y profesor)
const lista = (v) => (Array.isArray(v) && v.length ? v.join(", ") : "—");
const HAB = { speaking: "Hablar", listening: "Escuchar", reading: "Leer", writing: "Escribir" };

export function DiagnosticoResumen({ d }) {
  if (!d) return <p className="soft">Sin diagnóstico.</p>;
  const filas = [
    ["Objetivo", d.objetivo],
    ["Certificación que busca", d.certificacion || "Ninguna o sin definir"],
    ["Lo que quiere lograr", d.meta],
    ["Plazo", d.plazo + (d.evento ? ` · ${d.evento}` : "")],
    ["Nivel del test", d.nivel_test || "No hizo el test"],
    ["Dónde usará el inglés", lista(d.contextos)],
    ["Habilidades prioritarias", lista(d.habilidades)],
    ["Mayor dificultad", d.dificultad],
    ["Experiencia previa", d.experiencia + (d.noFunciono ? ` · No le funcionó: ${d.noFunciono}` : "")],
    ["Cómo aprende mejor", lista(d.estilos)],
    ["Disponibilidad", `${lista(d.dias)} · ${lista(d.franjas)} · ${d.porSemana || "?"} clase(s) por semana`],
  ];
  return (
    <div className="diag-resumen">
      <dl>{filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl>
      {d.autoeval && (
        <div className="autoeval">
          {Object.entries(HAB).map(([k, t]) => (
            <div key={k}><span>{t}</span><span className="puntos" aria-label={`${d.autoeval[k] ?? 0} de 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= (d.autoeval[k] ?? 0) ? "on" : ""} />)}</span></div>
          ))}
        </div>
      )}
      {d.muestra && <><h4>Muestra escrita</h4><blockquote>{d.muestra}</blockquote></>}
    </div>
  );
}
