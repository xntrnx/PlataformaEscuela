import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAuth } from "../../auth";
import { ESCUELA, waLink } from "../../escuela";
import { INICIO, LOGO } from "../../rutas";

// Encabezado y pie compartidos por todas las páginas públicas (portada, certificaciones, clases 1 a 1, método, test e inscripción).
// Un solo menú corto; el acceso de alumnos, profesores y administración vive en /entrar.

export function Cabecera() {
  const { sesion, perfil } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setAbierto(false), [pathname]);
  useEffect(() => {
    if (!abierto) return undefined;
    const esc = (e) => { if (e.key === "Escape") setAbierto(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [abierto]);

  // Con HashRouter un ancla "#contenido" cambiaría de ruta: el salto al contenido se hace con JS
  const saltar = (e) => {
    e.preventDefault();
    const m = document.querySelector("main");
    if (m) { m.tabIndex = -1; m.focus(); m.scrollIntoView(); }
  };

  return (
    <header className="cabecera">
      <a href="/" className="salto" onClick={saltar}>Saltar al contenido</a>
      <div className="envoltura">
        <Link to="/" className="marca" aria-label={`${ESCUELA.nombre}, inicio`}>
          <img src={LOGO} alt="" width="36" height="36" />
          <b>{ESCUELA.nombre}</b>
        </Link>
        <button className="menu-boton" aria-expanded={abierto} aria-controls="menu-principal" onClick={() => setAbierto(!abierto)}>{abierto ? "Cerrar" : "Menú"}</button>
        <nav id="menu-principal" className={"menu" + (abierto ? " abierto" : "")} aria-label="Principal">
          <div className="menu-enlaces">
            <NavLink to="/certificaciones">Certificaciones</NavLink>
            <NavLink to="/uno-a-uno">Clases 1 a 1</NavLink>
            <NavLink to="/metodo">Método</NavLink>
            <NavLink to="/diagnostico">Conoce tu nivel</NavLink>
          </div>
          <div className="menu-acciones">
            {sesion && perfil ? (
              <Link to={INICIO[perfil.rol]} className="btn sm">Mi plataforma</Link>
            ) : (
              <>
                <Link to="/entrar" className="btn quiet sm">Acceso</Link>
                <Link to="/contratar" className="btn sm">Inscríbete</Link>
              </>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}

export function PieSitio() {
  return (
    <footer className="pie-sitio">
      <div className="envoltura">
        <div className="pie-marca">
          <b>{ESCUELA.nombre}</b>
          <span>{ESCUELA.lema}</span>
        </div>
        <nav aria-label="Pie de página">
          <Link to="/certificaciones">Certificaciones</Link>
          <Link to="/uno-a-uno">Clases 1 a 1</Link>
          <Link to="/metodo">Método</Link>
          <Link to="/diagnostico">Conoce tu nivel</Link>
          <a href={waLink("Hola, quiero información de las clases de inglés")} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          {ESCUELA.instagram && <a href={ESCUELA.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>}
          <Link to="/entrar">Acceso a la plataforma</Link>
        </nav>
        <p className="pie-legal">
          <span>© {new Date().getFullYear()} {ESCUELA.nombre}</span>
          {ESCUELA.correo && <span>{ESCUELA.correo}</span>}
          <Link to="/aviso">Aviso de privacidad</Link>
        </p>
      </div>
    </footer>
  );
}

// Encabezado de las páginas internas del sitio (Certificaciones, 1 a 1, Método): título grande y una frase
export function EncabezadoPagina({ eyebrow, titulo, children }) {
  return (
    <section className="pag-cab">
      <div className="envoltura">
        <p className="eyebrow entra">{eyebrow}</p>
        <h1 className="entra" style={{ "--d": "60ms" }}>{titulo}</h1>
        <div className="entra" style={{ "--d": "120ms" }}>{children}</div>
      </div>
    </section>
  );
}

// Cierre con las dos acciones principales; se repite al final de cada página del sitio
export function CierreSitio({ titulo, texto }) {
  return (
    <section className="bloque cierre-sitio">
      <div className="envoltura">
        <h2>{titulo}</h2>
        <p>{texto}</p>
        <div className="hero-acciones">
          <Link to="/contratar" className="btn lg">Inscríbete <span className="flecha" aria-hidden="true">→</span></Link>
          <Link to="/diagnostico" className="btn ghost lg">Haz el test gratis</Link>
        </div>
      </div>
    </section>
  );
}
