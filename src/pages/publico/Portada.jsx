import { Link } from "react-router-dom";
import { ESCUELA, NIVELES, rutaInscripcion } from "../../escuela";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera, CierreSitio, PieSitio } from "./Sitio";

// La portada solo ayuda a decidir y a empezar: qué es, qué niveles hay y cómo inscribirse.
// El detalle de cada curso está en /cursos y el método completo en /metodo.

const MOTIVOS = [
  ["01", "Empiezas en tu nivel real", "Un test de ubicación decide tu curso, no la disponibilidad."],
  ["02", "Tu voz también se evalúa", "Entregas audios y tu docente te devuelve comentarios concretos."],
  ["03", "Ves tu avance", "Unidades, tareas y calificaciones siempre a la vista."],
];

export default function Portada() {
  const tarifas = useTarifas();
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <section className="inicio-hero">
          <div className="envoltura">
            <div>
              <p className="eyebrow entra">{ESCUELA.lema}</p>
              <h1 className="entra" style={{ "--d": "60ms" }}>Aprende inglés con un plan <em>hecho para tu nivel</em></h1>
              <p className="lede entra" style={{ "--d": "120ms" }}>Empieza con un diagnóstico, avanza módulo por módulo y mira tu progreso en cada paso.</p>
              <div className="hero-acciones entra" style={{ "--d": "180ms" }}>
                <Link to="/contratar" className="btn lg">Inscríbete <span className="flecha" aria-hidden="true">→</span></Link>
                <Link to="/diagnostico" className="btn ghost lg">Haz el test gratis</Link>
              </div>
              <p className="hero-meta entra" style={{ "--d": "240ms" }}>Test gratis · 14 preguntas · resultado inmediato</p>
            </div>
            <div className="tarjeta-test entra" style={{ "--d": "200ms" }} aria-hidden="true">
              <div className="tt-cab"><span>Test de nivel</span><span>5 / 14</span></div>
              <div className="tt-barra"><i /></div>
              <h3>She's been working here ___ 2019.</h3>
              <div className="tt-op sel"><i>A</i>since</div>
              <div className="tt-op"><i>B</i>for</div>
              <div className="tt-op"><i>C</i>from</div>
            </div>
          </div>
        </section>

        <section className="bloque papel" aria-labelledby="t-niveles">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Cursos</p>
              <h2 id="t-niveles">Elige tu nivel</h2>
              <p>Cada nivel son 4 módulos de un mes. Cada módulo cuesta {peso(tarifas.modulo)}.</p>
            </div>
            <div className="niveles-home">
              {NIVELES.map((n, i) => (
                <article className="nivel-card" key={n.nombre}>
                  <span className="num">0{i + 1}</span>
                  <h3>{n.nombre}</h3>
                  <p>{n.resumen}</p>
                  <Link to={rutaInscripcion(n)} className="btn oscuro" aria-label={`Inscribirme a ${n.nombre}`}>Inscribirme <span className="flecha" aria-hidden="true">→</span></Link>
                </article>
              ))}
            </div>
            <div className="aparte">
              <p><b>¿Prefieres atención personalizada?</b> Clases 1 a 1 desde {peso(tarifas.clase_particular)} por clase.</p>
              <div className="aparte-enlaces">
                <Link to="/contratar?servicio=particular" className="enlace-flecha">Clases 1 a 1 <span aria-hidden="true">→</span></Link>
                <Link to="/cursos" className="enlace-flecha">Ver todos los cursos <span aria-hidden="true">→</span></Link>
              </div>
            </div>
          </div>
        </section>

        <section className="bloque" aria-labelledby="t-motivos">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Por qué funciona</p>
              <h2 id="t-motivos">Medimos tu nivel. Tú ves cómo avanzas.</h2>
            </div>
            <ul className="motivos">
              {MOTIVOS.map(([n, t, d]) => (
                <li key={n}><span className="num">{n}</span><h3>{t}</h3><p>{d}</p></li>
              ))}
            </ul>
            <Link to="/metodo" className="enlace-flecha">Conoce el método <span aria-hidden="true">→</span></Link>
          </div>
        </section>

        <CierreSitio titulo="Empieza hoy" texto="Elige tu nivel e inscríbete en minutos, o descubre primero en qué nivel estás." />
      </main>
      <PieSitio />
    </div>
  );
}
