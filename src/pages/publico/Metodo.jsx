import { DIFERENCIADORES } from "../../escuela";
import { Cabecera, CierreSitio, EncabezadoPagina, PieSitio } from "./Sitio";

const PASOS = [
  ["01", "Conoce tu punto de partida", "Un examen diagnóstico de unos 10 minutos con gramática, vocabulario y lectura. Al terminar ves tu nivel y a qué certificaciones puedes apuntar."],
  ["02", "Elige tu certificación", "Te inscribes en línea, en el grupo de tu examen o en clases 1 a 1."],
  ["03", "Prepárate con seguimiento", "En la plataforma ves tus clases en línea, descargas materiales, entregas tareas, presentas prácticas de examen y consultas tus calificaciones."],
];

export default function Metodo() {
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <EncabezadoPagina eyebrow="Método" titulo={<>Primero medimos, <em>luego preparamos</em></>}>
          <p className="lede">Saber de dónde partes dice cuánto te falta para el examen que necesitas. Primero el diagnóstico, después la preparación y, en cada paso, evidencia de tu avance.</p>
        </EncabezadoPagina>

        <section className="bloque papel" aria-labelledby="t-como">
          <div className="envoltura">
            <div className="bloque-cab"><p className="eyebrow">Cómo funciona</p><h2 id="t-como">Del diagnóstico a tu certificación</h2></div>
            <ol className="motivos">
              {PASOS.map(([n, t, d]) => <li key={n}><span className="num">{n}</span><h3>{t}</h3><p>{d}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="bloque" aria-labelledby="t-pilares">
          <div className="envoltura">
            <div className="bloque-cab"><p className="eyebrow">Lo que nos distingue</p><h2 id="t-pilares">Cuatro razones para avanzar con claridad</h2></div>
            <div className="dos-col">
              {DIFERENCIADORES.map((d) => (
                <article className="opcion-card" key={d.titulo}>
                  <p className="eyebrow">{d.tag}</p>
                  <h3>{d.titulo}</h3>
                  <p>{d.texto}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <CierreSitio titulo="Pruébalo tú mismo" texto="Haz el test gratis para conocer tu nivel o elige directamente tu certificación." />
      </main>
      <PieSitio />
    </div>
  );
}
