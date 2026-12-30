import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes, Link, NavLink, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { configurado, ESCUELA_NOMBRE } from "./supabase";
import Portada from "./pages/publico/Portada";
import Certificaciones from "./pages/publico/Certificaciones";
import UnoAUno from "./pages/publico/UnoAUno";
import Metodo from "./pages/publico/Metodo";
import Diagnostico from "./pages/publico/Diagnostico";
import { Gracias } from "./pages/publico/Inscripcion";
import Contratar from "./pages/publico/Contratar";
import CrearContrasena from "./pages/CrearContrasena";
import Login from "./pages/Login";
import AlumnoHome from "./pages/alumno/AlumnoHome";
import Materiales from "./pages/alumno/Materiales";
import PresentarExamen from "./pages/alumno/PresentarExamen";
import ProfesorHome from "./pages/profesor/ProfesorHome";
import Grupo from "./pages/profesor/Grupo";
import Entregas from "./pages/profesor/Entregas";
import Examen from "./pages/profesor/Examen";
import AdminHome from "./pages/admin/AdminHome";
import { AvisoPublico, AceptarAviso } from "./pages/Aviso";
import { AVISO_VERSION } from "./aviso";
import { INICIO, LOGO } from "./rutas";

// Íconos de línea simples para el menú lateral
const I = {
  libro: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Zm0 14a2 2 0 0 1 2-2h13" />,
  grupo: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c.6-3.4 3-5.2 6-5.2s5.4 1.8 6 5.2" /><path d="M16 4.8a3 3 0 0 1 0 6M18.5 14.8c1.4.7 2.3 2.4 2.5 5.2" /></>,
  embudo: <path d="M3 4h18l-7 8v6l-4 2v-8L3 4Z" />,
  pago: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  usuario: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.8-3.8 3.6-6 7-6s6.2 2.2 7 6" /></>,
  curso: <path d="M3 8l9-4 9 4-9 4-9-4Zm4 2v5c2.8 2 7.2 2 10 0v-5" />,
  casa: <path d="M4 11l8-7 8 7v9H4v-9Zm6 9v-5h4v5" />,
  cupo: <path d="M5 20V10M12 20V4M19 20v-7" />,
  candado: <><rect x="5" y="10" width="14" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
};
const Icono = ({ n }) => <svg viewBox="0 0 24 24" aria-hidden="true">{I[n]}</svg>;

const MENU = {
  alumno: [["Mi aprendizaje", [["/alumno", "Mis cursos", "curso"], ["/alumno/materiales", "Materiales", "libro"]]]],
  profesor: [["Docencia", [["/profesor", "Mis grupos", "grupo"]]]],
  admin: [
    ["Ventas", [["/admin/prospectos", "Prospectos", "embudo"], ["/admin/inscripciones", "Inscripciones", "usuario"], ["/admin/cupos", "Cupos y espera", "cupo"], ["/admin/pagos", "Pagos", "pago"]]],
    ["Escuela", [["/admin/usuarios", "Usuarios", "usuario"], ["/admin/cursos", "Cursos", "curso"], ["/admin/grupos", "Grupos", "grupo"]]],
    ["Docencia", [["/profesor", "Vista de profesor", "libro"]]],
  ],
};
const ROL = { alumno: "Alumno", profesor: "Profesor", admin: "Administración" };

function Shell({ children }) {
  const { perfil, salir } = useAuth();
  const [abierto, setAbierto] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setAbierto(false), [pathname]);

  return (
    <div className="app">
      <a href="#contenido" className="salto" onClick={(e) => { e.preventDefault(); document.getElementById("contenido")?.focus(); }}>Saltar al contenido</a>
      <div className="barra-movil">
        <Link to={INICIO[perfil.rol]} className="marca"><img src={LOGO} alt="" width="32" height="32" /><b>{ESCUELA_NOMBRE}</b></Link>
        <button onClick={() => setAbierto(true)} aria-expanded={abierto} aria-controls="lateral">Menú</button>
      </div>
      <aside id="lateral" className={"lateral" + (abierto ? " abierto" : "")} onClick={(e) => { if (e.target === e.currentTarget) setAbierto(false); }}>
        <Link to="/" className="marca"><img src={LOGO} alt="" width="38" height="38" /><span><b>{ESCUELA_NOMBRE}</b><small>Plataforma</small></span></Link>
        <nav className="nav" aria-label="Menú principal">
          {MENU[perfil.rol].map(([grupo, items]) => (
            <div key={grupo}>
              <div className="nav-grupo">{grupo}</div>
              {items.map(([to, t, ic]) => (
                <NavLink key={to} to={to} end={to === "/profesor" || to === "/alumno"} className={({ isActive }) => (isActive ? "activo" : "")}><Icono n={ic} />{t}</NavLink>
              ))}
            </div>
          ))}
          <div className="nav-grupo">Sitio</div>
          <NavLink to="/" end className={({ isActive }) => (isActive ? "activo" : "")}><Icono n="casa" />Sitio de la escuela</NavLink>
          <NavLink to="/aviso" className={({ isActive }) => (isActive ? "activo" : "")}><Icono n="candado" />Aviso de privacidad</NavLink>
        </nav>
        <div className="yo">
          <div><b>{perfil.nombre}</b><small>{ROL[perfil.rol]}</small></div>
          <button className="btn ghost sm" onClick={salir}>Cerrar sesión</button>
        </div>
      </aside>
      <main id="contenido" tabIndex={-1} className="contenido">{children}</main>
    </div>
  );
}

// Zona privada: pide sesión, aplica el aviso de privacidad y el rol
function Privado({ roles, children }) {
  const { sesion, perfil, recargar, salir } = useAuth();
  if (sesion === undefined || (sesion && perfil === null)) return <p className="centro soft">Cargando…</p>;
  if (!sesion || !perfil) return <Navigate to="/entrar" replace />;
  if (perfil.rol === "alumno" && perfil.aviso_version !== AVISO_VERSION) return <AceptarAviso onAceptado={recargar} onSalir={salir} />;
  if (!roles.includes(perfil.rol)) return <Navigate to={INICIO[perfil.rol]} replace />;
  return <Shell>{children}</Shell>;
}

function Rutas() {
  return (
    <Routes>
      <Route path="/" element={<Portada />} />
      <Route path="/certificaciones" element={<Certificaciones />} />
      <Route path="/uno-a-uno" element={<UnoAUno />} />
      <Route path="/cursos" element={<Navigate to="/certificaciones" replace />} />{/* enlace anterior */}
      <Route path="/metodo" element={<Metodo />} />
      <Route path="/diagnostico" element={<Diagnostico />} />
      <Route path="/aviso" element={<AvisoPublico />} />
      <Route path="/contratar" element={<Contratar />} />
      <Route path="/inscripcion" element={<Contratar />} />
      <Route path="/inscripcion/gracias" element={<Gracias />} />
      <Route path="/crear-contrasena" element={<CrearContrasena />} />
      <Route path="/entrar" element={<Login />} />
      <Route path="/entrar/:rol" element={<Login />} />
      <Route path="/alumno" element={<Privado roles={["alumno"]}><AlumnoHome /></Privado>} />
      <Route path="/alumno/materiales" element={<Privado roles={["alumno"]}><Materiales /></Privado>} />
      <Route path="/alumno/examen/:id" element={<Privado roles={["alumno"]}><PresentarExamen /></Privado>} />
      <Route path="/profesor" element={<Privado roles={["profesor", "admin"]}><ProfesorHome /></Privado>} />
      <Route path="/profesor/grupo/:id" element={<Privado roles={["profesor", "admin"]}><Grupo /></Privado>} />
      <Route path="/profesor/tarea/:id" element={<Privado roles={["profesor", "admin"]}><Entregas /></Privado>} />
      <Route path="/profesor/examen/:id" element={<Privado roles={["profesor", "admin"]}><Examen /></Privado>} />
      <Route path="/admin" element={<Navigate to="/admin/prospectos" replace />} />
      <Route path="/admin/:seccion" element={<Privado roles={["admin"]}><AdminHome /></Privado>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// Vuelve arriba al cambiar de página
function ArribaAlNavegar() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  if (!configurado) {
    return <div className="centro"><h1>Falta configurar Supabase</h1><p>Crea el archivo <code>.env</code> a partir de <code>.env.example</code> y vuelve a compilar.</p></div>;
  }
  return <AuthProvider><HashRouter><ArribaAlNavegar /><Rutas /></HashRouter></AuthProvider>;
}
