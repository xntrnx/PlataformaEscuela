import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase, ESCUELA_NOMBRE } from "../supabase";

export default function Login({ aviso }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState(aviso || "");
  const [busy, setBusy] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setBusy(true); setMsg("");
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: pw });
    setBusy(false);
    if (error) setMsg("Correo o contraseña incorrectos.");
  }

  return (
    <div className="login">
      <p className="marca-sola">{ESCUELA_NOMBRE}</p>
      <h1>Entra a tu cuenta</h1>
      <p className="soft">Alumnos, profesores y administración entran aquí con el usuario que les dio la escuela.</p>
      <form onSubmit={entrar} className="stack-form">
        <label>Correo<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Contraseña<input type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} required /></label>
        {msg && <p className="error" role="alert">{msg}</p>}
        <button className="btn" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
      </form>
      <p className="soft sm" style={{ marginTop: 18 }}><Link to="/aviso">Aviso de privacidad</Link></p>
    </div>
  );
}
