import { Link } from "react-router-dom";
import { ESCUELA } from "../../escuela";
import { METAS, certsDeMeta, rutaInscripcion } from "../../certificaciones";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera, CierreSitio, PieSitio } from "./Sitio";

// La portada solo ayuda a decidir y a empezar: qué es, para qué certificaciones y cómo inscribirse.
// El detalle vive en /certificaciones, /uno-a-uno y /metodo.

const MOTIVOS = [
  ["01", "Enfocado en tu examen", "Practicas las habilidades y el formato que te van a evaluar."],
  ["02", "Tu voz también se evalúa", "Entregas audios y tu docente te devuelve comentarios concretos."],
  ["03", "Ves tu avance", "Clases, entregas y calificaciones siempre a la vista."],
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
              <h1 className="entra" style={{ "--d": "60ms" }}>Prepárate y <em>certifica tu inglés</em></h1>
              <p className="lede entra" style={{ "--d": "120ms" }}>Clases de preparación para IELTS, TOEFL, PTE, TOEIC y Cambridge B1 a C2. En grupo o uno a uno.</p>
              <div className="hero-acciones entra" style={{ "--d": "180ms" }}>
                <Link to="/certificaciones" className="btn lg">Ver certificaciones <span className="flecha" aria-hidden="true">→</span></Link>
                <Link to="/uno-a-uno" className="btn ghost lg">Clases 1 a 1</Link>
              </div>
              <p className="hero-meta entra" style={{ "--d": "240ms" }}>¿No sabes tu nivel? <Link to="/diagnostico">Haz el test gratis</Link> · 14 preguntas</p>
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

        <section className="bloque" aria-labelledby="t-metas">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Certificaciones</p>
              <h2 id="t-metas">¿Para qué la necesitas?</h2>
              <p>Toca tu certificación para inscribirte. Preparación en grupo por {peso(tarifas.modulo)} al mes.</p>
            </div>
            <div className="metas-home">
              {METAS.map((m) => (
                <article className="meta-card" key={m.id}>
                  <h3>{m.titulo}</h3>
                  <p>{m.texto}</p>
                  <ul className="cert-chips" aria-label={`Inscribirme: ${m.titulo}`}>
                    {certsDeMeta(m.id).map((c) => (
                      <li key={c.id}><Link to={rutaInscripcion(c)} aria-label={`Inscribirme a ${c.nombre}`}>{c.corto || c.nombre}</Link></li>
                    ))}
                  </ul>
                  <Link to={`/certificaciones?para=${m.id}`} className="enlace-flecha" aria-label={`Ver detalles: ${m.titulo}`}>Ver detalles <span aria-hidden="true">→</span></Link>
                </article>
              ))}
            </div>
            <div className="aparte">
              <div>
                <h3>Clases 1 a 1</h3>
                <p>Un profesor solo para ti: tu examen, tu trabajo o una entrevista. {peso(tarifas.clase_particular)} por clase.</p>
              </div>
              <div className="hero-acciones">
                <Link to="/contratar?servicio=particular" className="btn">Inscribirme 1 a 1 <span className="flecha" aria-hidden="true">→</span></Link>
                <Link to="/uno-a-uno" className="btn ghost">Cómo funcionan</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="bloque papel" aria-labelledby="t-motivos">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Por qué funciona</p>
              <h2 id="t-motivos">Meta clara, avance visible</h2>
            </div>
            <ul className="motivos">
              {MOTIVOS.map(([n, t, d]) => (
                <li key={n}><span className="num">{n}</span><h3>{t}</h3><p>{d}</p></li>
              ))}
            </ul>
            <Link to="/metodo" className="enlace-flecha">Conoce el método <span aria-hidden="true">→</span></Link>
          </div>
        </section>

        <CierreSitio titulo="Empieza hoy" texto="Elige tu certificación o tus clases 1 a 1 e inscríbete en minutos." />
      </main>
      <PieSitio />
    </div>
  );
}
