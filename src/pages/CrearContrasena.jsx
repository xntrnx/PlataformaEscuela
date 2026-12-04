import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { supabase, ESCUELA_NOMBRE } from "../supabase";
import { useAuth } from "../auth";
import { INICIO, LOGO } from "../rutas";

// A esta pantalla llega el alumno desde el correo de invitación o de "olvidé mi contraseña"
export default function CrearContrasena() {
  const { sesion, perfil, recargar } = useAuth();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [listo, setListo] = useState(false);

  if (sesion === undefined) return <p className="centro soft">Cargando…</p>;
  if (listo && perfil) return <Navigate to={INICIO[perfil.rol]} replace />;

  async function guardar(e) {
    e.preventDefault();
    setMsg("");
    if (pw.length < 8) return setMsg("Usa al menos 8 caracteres.");
    if (pw !== pw2) return setMsg("Las contraseñas no coinciden.");
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return setMsg("No se pudo guardar: " + error.message);
    recargar(); setListo(true);
  }

  return (
    <div className="acceso">
      <section className="acceso-marca">
        <Link to="/" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none", color: "inherit" }}>
          <img src={LOGO} alt="" width="44" height="44" style={{ borderRadius: 6 }} /><b style={{ font: "500 19px var(--serif)" }}>{ESCUELA_NOMBRE}</b>
        </Link>
        <div>
          <p className="eyebrow">Bienvenida</p>
          <h1>Crea tu <em>contraseña</em></h1>
          <p>Con tu correo y esta contraseña vas a entrar a tu plataforma: avance, materiales, tareas y calificaciones.</p>
        </div>
        <p className="sm extra"><Link to="/aviso">Aviso de privacidad</Link></p>
      </section>
      <section className="acceso-form">
        <div className="login">
          {!sesion ? (
            <>
              <h2>El enlace ya no es válido</h2>
              <p className="soft">Puede que haya expirado o que ya lo hayas usado. Pide uno nuevo desde la pantalla de acceso con “¿Olvidaste tu contraseña?”.</p>
              <Link to="/entrar/alumnos" className="btn">Ir al acceso</Link>
            </>
          ) : (
            <>
              <h2>Nueva contraseña</h2>
              <p className="soft sm">Cuenta: {sesion.user.email}</p>
              <form onSubmit={guardar} className="stack-form">
                <label>Contraseña (mínimo 8 caracteres)<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
                <label>Repite la contraseña<input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required /></label>
                {msg && <p className="error" role="alert">{msg}</p>}
                <button className="btn" disabled={busy}>{busy ? "Guardando…" : "Guardar y entrar"}</button>
              </form>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
