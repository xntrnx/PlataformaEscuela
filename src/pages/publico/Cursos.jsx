import { Link } from "react-router-dom";
import { ESPECIALES, NIVELES, rutaInscripcion, waLink } from "../../escuela";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera, EncabezadoPagina, PieSitio } from "./Sitio";

// Catálogo completo: cada curso trae su descripción, su precio y su botón para inscribirse.
export default function Cursos() {
  const tarifas = useTarifas();
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <EncabezadoPagina eyebrow="Cursos" titulo={<>Cuatro niveles, <em>un módulo al mes</em></>}>
          <p className="lede">Empiezas en el nivel que indica tu test y avanzas un módulo a la vez. Cada módulo-mes cuesta <b>{peso(tarifas.modulo)}</b>.</p>
          <Link to="/diagnostico" className="btn ghost">¿No sabes tu nivel? Haz el test gratis</Link>
        </EncabezadoPagina>

        <section className="bloque papel" aria-label="Niveles">
          <div className="envoltura">
            <ol className="nivel-lista">
              {NIVELES.map((n, i) => (
                <li className="nivel-fila" key={n.nombre}>
                  <div>
                    <span className="num">Nivel 0{i + 1}</span>
                    <h2>{n.nombre}</h2>
                    <p className="meta">4 módulos · 1 mes cada uno</p>
                  </div>
                  <div>
                    <p className="objetivo">{n.objetivo}</p>
                    <div className="modulos" aria-label={`Módulos de ${n.nombre}`}>{[1, 2, 3, 4].map((m) => <span key={m}>{n.nombre} {m}</span>)}</div>
                  </div>
                  <div className="nivel-precio">
                    <p><b>{peso(tarifas.modulo)}</b><small>por módulo-mes</small></p>
                    <Link to={rutaInscripcion(n)} className="btn oscuro">Inscribirme a {n.nombre} <span className="flecha" aria-hidden="true">→</span></Link>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bloque" aria-labelledby="t-otros">
          <div className="envoltura">
            <div className="bloque-cab">
              <p className="eyebrow">Otras formas de aprender</p>
              <h2 id="t-otros">Atención personalizada</h2>
            </div>
            <div className="dos-col">
              {ESPECIALES.map((e, i) => (
                <article className="opcion-card" key={e.tag}>
                  <p className="eyebrow">{i === 0 ? `Clases 1 a 1 · ${peso(tarifas.clase_particular)} por clase` : e.tag}</p>
                  <h3>{e.titulo}</h3>
                  <p>{e.texto}</p>
                  <Link to="/contratar?servicio=particular" className="btn">{i === 0 ? "Quiero clases 1 a 1" : "Quiero clases de Business English"} <span className="flecha" aria-hidden="true">→</span></Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bloque papel cierre-sitio">
          <div className="envoltura">
            <h2>¿Por cuál empezar?</h2>
            <p>Haz el test gratis y te decimos en qué nivel estás, o escríbenos y te orientamos.</p>
            <div className="hero-acciones">
              <Link to="/diagnostico" className="btn lg">Haz el test gratis <span className="flecha" aria-hidden="true">→</span></Link>
              <a className="btn ghost lg" href={waLink("Hola, quiero información de los cursos de inglés")} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp</a>
            </div>
          </div>
        </section>
      </main>
      <PieSitio />
    </div>
  );
}
