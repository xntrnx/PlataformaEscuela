import { Link } from "react-router-dom";
import { DURACION_CLASE_MIN, PAQUETES, VIGENCIA_PARTICULAR_DIAS } from "../../contratos";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera, CierreSitio, EncabezadoPagina, PieSitio } from "./Sitio";

const PASOS = [
  ["01", "Diagnóstico a fondo", "Al inscribirte haces el examen diagnóstico y nos cuentas tu objetivo, tu fecha y lo que más se te dificulta."],
  ["02", "Tu estrategia", "Tu profesor diseña un plan para ti antes de la primera clase."],
  ["03", "Clases y seguimiento", "Agendan los horarios juntos; materiales y avance quedan en la plataforma."],
];

const USOS = [
  ["Tu certificación", "Práctica del formato y de cada habilidad del examen que te piden."],
  ["Inglés para el trabajo", "Correos, juntas, negociaciones y presentaciones de tu industria."],
  ["Entrevistas", "Respuestas claras y ensayo de la entrevista que viene."],
  ["Viaje o mudanza", "Lo que vas a necesitar al llegar: trámites, casa, escuela, médico."],
];

export default function UnoAUno() {
  const tarifas = useTarifas();
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <EncabezadoPagina eyebrow="Clases 1 a 1" titulo={<>Un plan <em>solo para ti</em></>}>
          <p className="lede">Un profesor contigo, uno a uno, al ritmo y con el objetivo que tú necesitas. Clases de {DURACION_CLASE_MIN} minutos por <b>{peso(tarifas.clase_particular)}</b>.</p>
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

        <section className="bloque" aria-labelledby="t-paquetes">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Paquetes</p>
              <h2 id="t-paquetes">¿Cuántas clases quieres?</h2>
              <p>Se toman dentro de los {VIGENCIA_PARTICULAR_DIAS} días siguientes al pago.</p>
            </div>
            <div className="paquetes-sitio">
              {PAQUETES.map((n) => (
                <Link key={n} to={`/contratar?servicio=particular&clases=${n}`} className="paquete">
                  <b>{n} {n === 1 ? "clase" : "clases"}</b>
                  <span>{peso(n * tarifas.clase_particular)}</span>
                  <i>Elegir <span aria-hidden="true">→</span></i>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <CierreSitio titulo="Empieza con un diagnóstico" texto="Inscríbete a tus clases 1 a 1 o conoce primero tu nivel con el test gratis." />
      </main>
      <PieSitio />
    </div>
  );
}
