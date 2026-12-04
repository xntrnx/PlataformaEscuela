import { useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { supabase, ESCUELA_NOMBRE, SITIO } from "../supabase";
import { useAuth } from "../auth";
import { INICIO, LOGO } from "../rutas";

const ROLES = {
  alumnos: ["Alumnos", "Revisa tu progreso, entrega tus tareas y consulta tus calificaciones."],
  profesores: ["Profesores", "Asigna tareas, califica entregas y lleva el avance de tus grupos."],
  administracion: ["Administración", "Prospectos, pagos, usuarios, cursos y grupos de la escuela."],
};

export default function Login() {
  const { rol } = useParams();
  const { sesion, perfil, error: errPerfil } = useAuth();
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState(() => { try { const m = sessionStorage.getItem("aviso_acceso"); sessionStorage.removeItem("aviso_acceso"); return m || ""; } catch { return ""; } });
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  if (sesion && perfil) return <Navigate to={INICIO[perfil.rol]} replace />;
  const info = ROLES[rol];

  async function entrar(e) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) setMsg("Correo o contraseña incorrectos.");
  }

  async function olvide() {
    setMsg(""); setOk("");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return setMsg("Escribe tu correo arriba y vuelve a tocar “¿Olvidaste tu contraseña?”.");
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: SITIO + "/" });
    setBusy(false);
    if (error) setMsg("No se pudo enviar el correo: " + error.message);
    else setOk("Si ese correo está registrado, te llegará un enlace para crear una contraseña nueva.");
  }

  return (
    <div className="acceso">
      <section className="acceso-marca">
        <Link to="/" className="marca" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "inherit" }}>
          <img src={LOGO} alt="" width="44" height="44" style={{ borderRadius: 6 }} /><b style={{ font: "500 19px var(--serif)" }}>{ESCUELA_NOMBRE}</b>
        </Link>
        <div>
          <p className="eyebrow">Plataforma de la escuela</p>
          <h1>{info ? <>Acceso para <em>{info[0].toLowerCase()}</em></> : <>Tu inglés, <em>en un solo lugar</em></>}</h1>
          <p>{info ? info[1] : "Alumnos, profesores y administración entran aquí con el usuario que les dio la escuela."}</p>
        </div>
        <p className="sm extra"><Link to="/">← Volver al sitio</Link> · <Link to="/aviso">Aviso de privacidad</Link></p>
      </section>
      <section className="acceso-form">
        <div className="login">
          <h2>Iniciar sesión</h2>
          <nav className="roles" aria-label="Tipo de acceso">
            {Object.entries(ROLES).map(([k, [t]]) => <Link key={k} to={`/entrar/${k}`} className={rol === k ? "activo" : ""}>{t}</Link>)}
          </nav>
          <form onSubmit={entrar} className="stack-form">
            <label>Correo<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
            <label>Contraseña<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
            {(msg || (sesion && errPerfil)) && <p className="error" role="alert">{msg || errPerfil}</p>}
            {ok && <p className="ok" role="status" style={{ margin: 0 }}>{ok}</p>}
            <button className="btn" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
          </form>
          <p className="sm" style={{ marginTop: 18 }}><button type="button" className="link" onClick={olvide} disabled={busy}>¿Olvidaste tu contraseña?</button></p>
          <p className="soft sm">¿Te acabas de inscribir? Revisa tu correo: te enviamos un enlace para crear tu contraseña.</p>
        </div>
      </section>
    </div>
  );
}
