import { DIFERENCIADORES } from "../../escuela";
import { Cabecera, CierreSitio, EncabezadoPagina, PieSitio } from "./Sitio";

const PASOS = [
  ["01", "Haz el test", "Gramática, vocabulario y lectura en 14 preguntas. Te toma unos 5 minutos."],
  ["02", "Recibe tu recomendación", "Ves tu nivel al instante y el curso que corresponde a tu puntaje. Te inscribes en línea en minutos."],
  ["03", "Aprende con seguimiento", "En la plataforma ves tu progreso por unidades, descargas tus libros y hojas de trabajo, entregas tus tareas y consultas tus calificaciones."],
];

export default function Metodo() {
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <EncabezadoPagina eyebrow="Método" titulo={<>No adivinamos tu nivel: <em>lo medimos</em></>}>
          <p className="lede">La mayoría de los cursos te venden un paquete y después ven qué tal hablas. Aquí es al revés: primero diagnóstico, luego un plan por módulos y, en cada paso, evidencia de tu avance.</p>
        </EncabezadoPagina>

        <section className="bloque papel" aria-labelledby="t-como">
          <div className="envoltura">
            <div className="bloque-cab"><p className="eyebrow">Cómo funciona</p><h2 id="t-como">Del diagnóstico a hablar con confianza</h2></div>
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

        <CierreSitio titulo="Pruébalo tú mismo" texto="Haz el test gratis para conocer tu nivel o elige directamente tu curso." />
      </main>
      <PieSitio />
    </div>
  );
}
