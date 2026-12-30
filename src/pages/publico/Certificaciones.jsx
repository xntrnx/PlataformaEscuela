import { Link, useSearchParams } from "react-router-dom";
import { waLink } from "../../escuela";
import { AVISO_EXAMENES, CERTIFICACIONES, METAS, certsDeMeta, rutaInscripcion } from "../../certificaciones";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera, CierreSitio, EncabezadoPagina, PieSitio } from "./Sitio";

export default function Certificaciones() {
  const tarifas = useTarifas();
  const [params, setParams] = useSearchParams();
  const elegida = METAS.find((m) => m.id === params.get("para"))?.id || null;
  const metas = elegida ? METAS.filter((m) => m.id === elegida) : METAS;
  const filtrar = (id) => setParams(id ? { para: id } : {}, { replace: true });
  const Filtro = ({ id, texto }) => (
    <button type="button" className={"filtro" + (elegida === id ? " si" : "")} aria-pressed={elegida === id} onClick={() => filtrar(id)}>{texto}</button>
  );

  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <EncabezadoPagina eyebrow="Certificaciones" titulo={<>Prepárate para <em>el examen que te piden</em></>}>
          <p className="lede">{CERTIFICACIONES.length} certificaciones de inglés que puedes presentar en México. En grupo por <b>{peso(tarifas.modulo)}</b> al mes, o 1 a 1 por <b>{peso(tarifas.clase_particular)}</b> la clase.</p>
          <Link to="/diagnostico" className="btn ghost">¿No sabes cuál te conviene? Haz el test gratis</Link>
        </EncabezadoPagina>

        <section className="bloque certs" aria-label="Certificaciones disponibles">
          <div className="envoltura">
            <div className="filtros" role="group" aria-label="Filtrar por objetivo">
              <Filtro id={null} texto="Todas" />
              {METAS.map((m) => <Filtro key={m.id} id={m.id} texto={m.titulo} />)}
            </div>
            {metas.map((m) => (
              <section className="cert-grupo" key={m.id} aria-labelledby={`g-${m.id}`}>
                <div className="cert-grupo-cab"><h2 id={`g-${m.id}`}>{m.titulo}</h2><p>{m.texto}</p></div>
                <div className="cert-rejilla">
                  {certsDeMeta(m.id).map((c) => (
                    <article className="cert-card" key={c.id}>
                      <p className="cert-org">{c.organismo}</p>
                      <h3>{c.nombre}</h3>
                      <p>{c.resumen}</p>
                      <Link to={rutaInscripcion(c)} className="btn sm" aria-label={`Inscribirme a ${c.nombre}`}>Inscribirme <span className="flecha" aria-hidden="true">→</span></Link>
                    </article>
                  ))}
                </div>
              </section>
            ))}
            <p className="nota-legal">{AVISO_EXAMENES}</p>
            <div className="aparte">
              <div>
                <h3>¿No ves la tuya o no hay grupo?</h3>
                <p>Prepárala en clases 1 a 1, o escríbenos y te orientamos.</p>
              </div>
              <div className="hero-acciones">
                <Link to="/uno-a-uno" className="btn">Clases 1 a 1 <span className="flecha" aria-hidden="true">→</span></Link>
                <a className="btn ghost" href={waLink("Hola, quiero preparar una certificación de inglés y no sé cuál me conviene.")} target="_blank" rel="noopener noreferrer">Escríbenos</a>
              </div>
            </div>
          </div>
        </section>

        <CierreSitio titulo="¿Ya sabes cuál necesitas?" texto="Inscríbete en minutos, o descubre primero en qué nivel estás." />
      </main>
      <PieSitio />
    </div>
  );
}
