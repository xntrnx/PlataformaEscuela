import { Link } from "react-router-dom";
import { DURACION_CLASE_MIN, VIGENCIA_PARTICULAR_DIAS } from "../../contratos";
import { waLink } from "../../escuela";
import { Cabecera, CierreSitio, EncabezadoPagina, PieSitio } from "./Sitio";

const PASOS = [
  ["01", "Diagnóstico a fondo", "Te registras sin pagar: haces el examen diagnóstico y nos cuentas tu objetivo, tu fecha y lo que más se te dificulta."],
  ["02", "Tu plan y tu precio", "Te contactamos, acordamos las clases y el precio, y tu profesor diseña tu estrategia."],
  ["03", "Clases y seguimiento", "Agendan los horarios juntos; materiales y avance quedan en la plataforma."],
];

const USOS = [
  ["Tu certificación", "Práctica del formato y de cada habilidad del examen que te piden."],
  ["Inglés para el trabajo", "Correos, juntas, negociaciones y presentaciones de tu industria."],
  ["Entrevistas", "Respuestas claras y ensayo de la entrevista que viene."],
  ["Viaje o mudanza", "Lo que vas a necesitar al llegar: trámites, casa, escuela, médico."],
];

export default function UnoAUno() {
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <EncabezadoPagina eyebrow="Clases 1 a 1" titulo={<>Un plan <em>solo para ti</em></>}>
          <p className="lede">Un profesor contigo, uno a uno, al ritmo y con el objetivo que tú necesitas. Sesiones de {DURACION_CLASE_MIN} minutos, con un precio acordado según tus objetivos.</p>
          <Link to="/contratar?servicio=particular" className="btn lg">Inscribirme 1 a 1 <span className="flecha" aria-hidden="true">→</span></Link>
        </EncabezadoPagina>

        <section className="bloque" aria-labelledby="t-como">
          <div className="envoltura">
            <div className="bloque-cab"><p className="eyebrow">Cómo funciona</p><h2 id="t-como">Tres pasos para empezar</h2></div>
            <ol className="motivos">
              {PASOS.map(([n, t, d]) => <li key={n}><span className="num">{n}</span><h3>{t}</h3><p>{d}</p></li>)}
            </ol>
          </div>
        </section>

        <section className="bloque papel" aria-labelledby="t-usos">
          <div className="envoltura">
            <div className="bloque-cab"><p className="eyebrow">Para qué</p><h2 id="t-usos">Se adaptan a tu objetivo</h2></div>
            <div className="dos-col">
              {USOS.map(([t, d]) => <article className="opcion-card" key={t}><h3>{t}</h3><p>{d}</p></article>)}
            </div>
          </div>
        </section>

        <section className="bloque" aria-labelledby="t-precio">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Precio</p>
              <h2 id="t-precio">Se acuerda según lo que necesitas</h2>
              <p>No hay una tarifa fija: cuántas clases, cada cuánto y el costo dependen de tu objetivo y tus tiempos. Las clases se toman dentro de los {VIGENCIA_PARTICULAR_DIAS} días siguientes a cada pago.</p>
            </div>
            <div className="hero-acciones">
              <Link to="/contratar?servicio=particular" className="btn">Registrarme sin pagar <span className="flecha" aria-hidden="true">→</span></Link>
              <a className="btn ghost" href={waLink("Hola, quiero información sobre las clases 1 a 1.")} target="_blank" rel="noopener noreferrer">Preguntar por WhatsApp</a>
            </div>
          </div>
        </section>

        <CierreSitio titulo="Empieza con un diagnóstico" texto="Regístrate en clases 1 a 1 o conoce primero tu nivel con el test gratis." />
      </main>
      <PieSitio />
    </div>
  );
}
