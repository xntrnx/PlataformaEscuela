import { HashRouter, Navigate, Route, Routes, Link, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./auth";
import { configurado, ESCUELA_NOMBRE } from "./supabase";
import Login from "./pages/Login";
import AlumnoHome from "./pages/alumno/AlumnoHome";
import ProfesorHome from "./pages/profesor/ProfesorHome";
import Grupo from "./pages/profesor/Grupo";
import Entregas from "./pages/profesor/Entregas";
import Examen from "./pages/profesor/Examen";
import AdminHome from "./pages/admin/AdminHome";
import { AvisoPublico, AceptarAviso } from "./pages/Aviso";
import { AVISO_VERSION } from "./aviso";

const INICIO = { alumno: "/alumno", profesor: "/profesor", admin: "/admin" };

function Shell({ children }) {
  const { perfil, salir } = useAuth();
  return (
    <>
      <header className="topbar">
        <Link to="/" className="marca">{ESCUELA_NOMBRE}</Link>
        <div className="usuario">
          <span>{perfil.nombre}<small>{perfil.rol === "admin" ? "Administración" : perfil.rol === "profesor" ? "Profesor" : "Alumno"}</small></span>
          <button className="btn ghost sm" onClick={salir}>Salir</button>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="pie"><Link to="/aviso">Aviso de privacidad</Link></footer>
    </>
  );
}

// Solo deja pasar al rol indicado (el admin también puede entrar a las vistas de profesor)
function Solo({ roles, children }) {
  const { perfil } = useAuth();
  if (!roles.includes(perfil.rol)) return <Navigate to={INICIO[perfil.rol]} replace />;
  return <Shell>{children}</Shell>;
}

function Rutas() {
  const { sesion, perfil, error, recargar, salir } = useAuth();
  const { pathname } = useLocation();
  if (pathname === "/aviso") return <AvisoPublico />;
  if (sesion === undefined || (sesion && perfil === null)) return <p className="centro soft">Cargando…</p>;
  if (!sesion || !perfil) return <Login aviso={error} />;
  // Los alumnos aceptan el aviso al entrar por primera vez y cada vez que cambia de versión
  if (perfil.rol === "alumno" && perfil.aviso_version !== AVISO_VERSION) return <AceptarAviso onAceptado={recargar} onSalir={salir} />;
  return (
    <Routes>
      <Route path="/" element={<Navigate to={INICIO[perfil.rol]} replace />} />
      <Route path="/alumno" element={<Solo roles={["alumno"]}><AlumnoHome /></Solo>} />
      <Route path="/profesor" element={<Solo roles={["profesor", "admin"]}><ProfesorHome /></Solo>} />
      <Route path="/profesor/grupo/:id" element={<Solo roles={["profesor", "admin"]}><Grupo /></Solo>} />
      <Route path="/profesor/tarea/:id" element={<Solo roles={["profesor", "admin"]}><Entregas /></Solo>} />
      <Route path="/profesor/examen/:id" element={<Solo roles={["profesor", "admin"]}><Examen /></Solo>} />
      <Route path="/admin" element={<Solo roles={["admin"]}><AdminHome /></Solo>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  if (!configurado) {
    return <div className="centro"><h1>Falta configurar Supabase</h1><p>Crea el archivo <code>.env</code> a partir de <code>.env.example</code> y vuelve a compilar.</p></div>;
  }
  return <AuthProvider><HashRouter><Rutas /></HashRouter></AuthProvider>;
}
