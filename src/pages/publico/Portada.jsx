import { Link, useSearchParams } from "react-router-dom";
import { ESCUELA } from "../../escuela";
import { PERFILES, certPorId, rutaInscripcion } from "../../certificaciones";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera, CierreSitio, PieSitio } from "./Sitio";

// La portada solo ayuda a decidir y a empezar: qué es, qué certificación te piden y cómo inscribirse.
// El detalle vive en /certificaciones, /uno-a-uno y /metodo.

// Lo que distingue la experiencia: análisis de necesidades → estrategia → práctica real.
const PASOS = [
  ["01", "Analizamos lo que necesitas", "Tu objetivo, tus tiempos, dónde vas a usar el inglés y qué es lo que más se te dificulta."],
  ["02", "Diseñamos tu estrategia", "Con ese análisis se decide qué trabajar primero, con qué material y a qué ritmo, para que a ti te funcione."],
  ["03", "Practicas como en la vida real", "Conversas sobre situaciones que sí vas a vivir, entregas audios y recibes comentarios concretos de tu docente."],
];

// Situación, una frase que se oye o se dice ahí, y lo que se entrena con ella.
const SITUACIONES = [
  ["Entrevista de trabajo", "Tell me about a problem you solved.", "Contar tu experiencia con un ejemplo claro, sin recitarlo de memoria."],
  ["Junta con clientes", "Could we move the deadline to Friday?", "Pedir y negociar con el tono correcto."],
  ["Clase o seminario", "I see your point, but I’d argue that…", "Opinar y discrepar con seguridad y cortesía."],
  ["Migración y viaje", "What is the purpose of your visit?", "Entender a la primera y responder sin titubear."],
];

export default function Portada() {
  const tarifas = useTarifas();
  // La elección va en la URL (?perfil=scholar) para que no se pierda al volver atrás.
  const [params, setParams] = useSearchParams();
  const perfil = PERFILES.find((p) => p.id === params.get("perfil")) || null;
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <section className="inicio-hero">
          <div className="envoltura">
            <div className="hero-texto">
              <p className="eyebrow entra">{ESCUELA.lema}</p>
              <h1 className="entra" style={{ "--d": "60ms" }}>Prepárate y <em>certifica tu inglés</em></h1>
              <p className="lede entra" style={{ "--d": "120ms" }}>Preparación para exámenes Cambridge, IELTS, TOEFL, PTE y TOEIC. En grupo o uno a uno.</p>
            </div>
            <div className={"elige entra" + (perfil ? " abierto" : "")} style={{ "--d": "200ms" }}>
              <h2 id="t-elige">¿Para qué necesitas tu inglés?</h2>
              <div className="dual" role="group" aria-labelledby="t-elige">
                {PERFILES.map((p) => (
                  <button type="button" key={p.id} className={perfil?.id === p.id ? "si" : ""} aria-pressed={perfil?.id === p.id} onClick={() => setParams({ perfil: p.id }, { replace: true })}>
                    <b>{p.titulo}</b><span>{p.sub}</span>
                  </button>
                ))}
              </div>
              <div aria-live="polite">
                {!perfil ? <p className="elige-nota">Elige una opción y te decimos qué certificación suelen pedir.</p> : (
                  <div className="sugerencias" key={perfil.id}>
                    {perfil.casos.map((c) => (
                      <div key={c.titulo}>
                        <h3>{c.titulo}</h3>
                        <ul className="cert-chips" aria-label={`Inscribirme: ${c.titulo}`}>
                          {c.ids.map(certPorId).map((x) => (
                            <li key={x.id}><Link to={rutaInscripcion(x)} aria-label={`Inscribirme a ${x.nombre}`}>{x.corto || x.nombre}</Link></li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    <p className="elige-nota">Toca una para inscribirte: en grupo, {peso(tarifas.modulo)} al mes. Confirma antes qué examen y puntaje te piden.</p>
                    <div className="especialidad">
                      <div>
                        <h3>Clases de especialidad 1 a 1</h3>
                        <p>{perfil.particular} {peso(tarifas.clase_particular)} por clase.</p>
                      </div>
                      <Link to={`/contratar?servicio=particular&perfil=${perfil.id}`} className="btn">Inscribirme 1 a 1 <span className="flecha" aria-hidden="true">→</span></Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="hero-extra">
              <div className="hero-acciones entra" style={{ "--d": "180ms" }}>
                <Link to="/certificaciones" className="btn lg">Ver certificaciones <span className="flecha" aria-hidden="true">→</span></Link>
                <Link to="/uno-a-uno" className="btn ghost lg">Clases 1 a 1</Link>
              </div>
              <p className="hero-meta entra" style={{ "--d": "240ms" }}>¿No sabes tu nivel? <Link to="/diagnostico">Haz el test gratis</Link> · 14 preguntas</p>
            </div>
          </div>
        </section>

        <section className="bloque papel" aria-labelledby="t-motivos">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Lo que obtienes</p>
              <h2 id="t-motivos">Una estrategia pensada para ti</h2>
              <p>No todos aprenden igual ni necesitan lo mismo. Primero entendemos tu caso y después enseñamos.</p>
            </div>
            <ol className="motivos">
              {PASOS.map(([n, t, d]) => (
                <li key={n}><span className="num">{n}</span><h3>{t}</h3><p>{d}</p></li>
              ))}
            </ol>
            <h3 className="situaciones-titulo" id="t-situaciones">Ejemplos de conversaciones que practicas</h3>
            <ul className="situaciones" aria-labelledby="t-situaciones">
              {SITUACIONES.map(([lugar, frase, uso]) => (
                <li key={lugar}><span className="num">{lugar}</span><p className="frase" lang="en">“{frase}”</p><p>{uso}</p></li>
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
