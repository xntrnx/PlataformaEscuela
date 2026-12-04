import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../auth";
import { ESCUELA, NIVELES, ESPECIALES, DIFERENCIADORES, waLink } from "../../escuela";
import { INICIO, LOGO } from "../../rutas";

// Con HashRouter los anclas "#seccion" cambiarían de ruta; por eso se hace scroll con JS
const irA = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); };

export function Cabecera() {
  const { sesion, perfil } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <header className="cabecera">
      <div className="envoltura">
        <Link to="/" className="marca" onClick={cerrar}>
          <img src={LOGO} alt="" width="40" height="40" />
          <span><b>{ESCUELA.nombre}</b><small>{ESCUELA.lema}</small></span>
        </Link>
        <button className="menu-boton" aria-expanded={abierto} aria-controls="menu-principal" onClick={() => setAbierto(!abierto)}>{abierto ? "Cerrar" : "Menú"}</button>
        <nav id="menu-principal" className={"menu" + (abierto ? " abierto" : "")} aria-label="Principal">
          <a href="#cursos" onClick={(e) => { cerrar(); irA("cursos")(e); }}>Cursos</a>
          <a href="#metodo" onClick={(e) => { cerrar(); irA("metodo")(e); }}>Método</a>
          {sesion && perfil ? (
            <Link to={INICIO[perfil.rol]} onClick={cerrar}>Mi plataforma</Link>
          ) : (
            <>
              <Link to="/entrar/alumnos" onClick={cerrar}>Alumnos</Link>
              <Link to="/entrar/profesores" onClick={cerrar}>Profesores</Link>
              <Link to="/entrar/administracion" onClick={cerrar}>Administración</Link>
            </>
          )}
          <Link to="/diagnostico" className="btn sm" onClick={cerrar}>Conoce tu nivel</Link>
        </nav>
      </div>
    </header>
  );
}

export function PieSitio() {
  return (
    <footer className="pie-sitio">
      <div className="envoltura">
        <span>© {new Date().getFullYear()} {ESCUELA.nombre}</span>
        <nav aria-label="Pie de página">
          <a href={waLink("Hola, quiero información de los cursos de inglés")} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          {ESCUELA.instagram && <a href={ESCUELA.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}
          {ESCUELA.correo && <span>{ESCUELA.correo}</span>}
          <Link to="/aviso">Aviso de privacidad</Link>
          <Link to="/entrar">Acceso a la plataforma</Link>
        </nav>
      </div>
    </footer>
  );
}

export default function Portada() {
  return (
    <div className="sitio">
      <Cabecera />
      <main>
        <section className="envoltura hero">
          <div>
            <p className="eyebrow">{ESCUELA.lema}</p>
            <h1>Aprende inglés con un plan <em>hecho para tu nivel</em></h1>
            <p className="lede">Antes de recomendarte un curso, hacemos un diagnóstico. Así empiezas justo donde estás y avanzas módulo por módulo, con seguimiento real de tu progreso.</p>
            <div className="hero-acciones">
              <Link to="/diagnostico" className="btn xl">Conoce tu nivel de inglés →</Link>
              <a className="btn ghost" href={waLink("Hola, quiero información de los cursos de inglés")} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp</a>
            </div>
            <p className="hero-nota">Test gratis · 14 preguntas · resultado inmediato</p>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="ficha">
              <div className="membrete"><span>Test de ubicación</span><span>Formulario A</span></div>
              <p className="eyebrow" style={{ color: "var(--oro-texto)" }}>Pregunta 5 / 14</p>
              <h3>She's been working here ___ 2019.</h3>
              <div className="op si"><i>A</i>since</div>
              <div className="op"><i>B</i>for</div>
              <div className="op"><i>C</i>from</div>
              <div className="op"><i>D</i>at</div>
            </div>
            <div className="sello"><span><b>5 min</b>Gratis</span></div>
          </div>
        </section>

        <section className="banda">
          <div className="envoltura">
            <div className="titulo-banda"><p className="eyebrow">Cómo funciona</p><h2>Del diagnóstico a hablar con confianza</h2></div>
            <div className="pasos">
              <div className="paso"><h3>Haz el test</h3><p>Gramática, vocabulario y lectura en 14 preguntas. Te toma unos 5 minutos.</p></div>
              <div className="paso"><h3>Recibe tu recomendación</h3><p>Ves tu nivel al instante y el curso que corresponde a tu puntaje. Nos escribes por WhatsApp para inscribirte.</p></div>
              <div className="paso"><h3>Aprende con seguimiento</h3><p>En la plataforma ves tu progreso por unidades, descargas tus libros y hojas de trabajo, entregas tus tareas y consultas tus calificaciones.</p></div>
            </div>
          </div>
        </section>

        <section className="banda clara" id="cursos">
          <div className="envoltura">
            <div className="titulo-banda"><p className="eyebrow">Cursos</p><h2>Cuatro niveles, cada uno en 4 módulos de un mes</h2>
              <p>Empiezas en el nivel que indica tu test y avanzas un módulo a la vez. Cada módulo-mes cuesta <b>$1,500 MXN</b>; clases particulares 1 a 1, <b>$700 MXN</b> por clase.</p></div>
            <div className="niveles">
              {NIVELES.map((n) => (
                <article className="nivel" key={n.nombre}>
                  <h3>{n.nombre}</h3>
                  <p>{n.objetivo}</p>
                  <div className="modulos">{[1, 2, 3, 4].map((i) => <span key={i}>{n.nombre} {i}</span>)}</div>
                </article>
              ))}
            </div>
            <div className="especiales">
              {ESPECIALES.map((e) => (
                <article className="especial" key={e.tag}><p className="eyebrow">{e.tag}</p><h3>{e.titulo}</h3><p>{e.texto}</p>
                  <Link to="/contratar?servicio=particular" className="btn sm" style={{ marginTop: 14 }}>Quiero clases 1 a 1</Link></article>
              ))}
            </div>
          </div>
        </section>

        <section className="banda" id="metodo">
          <div className="envoltura">
            <div className="titulo-banda">
              <p className="eyebrow">Método</p>
              <h2>No adivinamos tu nivel: lo medimos. Y tú ves cómo avanzas.</h2>
              <p style={{ color: "var(--crema-2)" }}>La mayoría de los cursos te venden un paquete y después ven qué tal hablas. Aquí es al revés: primero diagnóstico, luego un plan por módulos y, en cada paso, evidencia de tu avance.</p>
            </div>
            <div className="pilares">
              {DIFERENCIADORES.map((d) => (
                <article className="pilar" key={d.titulo}>
                  <p className="eyebrow">{d.tag}</p>
                  <h3>{d.titulo}</h3>
                  <p>{d.texto}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="banda clara" id="plataforma">
          <div className="envoltura">
            <div className="titulo-banda"><p className="eyebrow">Plataforma</p><h2>¿Ya eres parte de la escuela?</h2><p>Entra con el usuario que te dio la escuela.</p></div>
            <div className="portal">
              <Link to="/entrar/alumnos"><h3>Alumnos</h3><p>Tu progreso, tus materiales, tus tareas y tus calificaciones.</p><span>Entrar →</span></Link>
              <Link to="/entrar/profesores"><h3>Profesores</h3><p>Tus grupos, materiales, tareas por calificar y exámenes.</p><span>Entrar →</span></Link>
              <Link to="/entrar/administracion"><h3>Administración</h3><p>Prospectos, pagos, usuarios y grupos.</p><span>Entrar →</span></Link>
            </div>
          </div>
        </section>

        <section className="envoltura cierre">
          <p className="eyebrow">Empieza hoy</p>
          <h2>¿En qué nivel de inglés <em>estás realmente?</em></h2>
          <p>Descúbrelo en 5 minutos y recibe una recomendación de curso a tu medida.</p>
          <div className="hero-acciones"><Link to="/diagnostico" className="btn xl">Conoce tu nivel de inglés →</Link><Link to="/contratar" className="btn ghost">Ya sé mi nivel: contratar</Link></div>
        </section>
      </main>
      <PieSitio />
    </div>
  );
}
