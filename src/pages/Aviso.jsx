import { useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../supabase";
import { SECCIONES, AVISO_FECHA, AVISO_VERSION } from "../aviso";

function Texto() {
  return (
    <>
      {SECCIONES.map(([titulo, partes]) => (
        <section key={titulo}>
          <h2>{titulo}</h2>
          {partes.map((p, i) => (Array.isArray(p)
            ? <ul key={i}>{p.map((x) => <li key={x}>{x}</li>)}</ul>
            : <p key={i}>{p}</p>))}
        </section>
      ))}
      <p className="soft sm">Última actualización: {AVISO_FECHA} (versión {AVISO_VERSION}).</p>
    </>
  );
}

// Página pública: se abre desde el login y desde el pie de la plataforma
export function AvisoPublico() {
  return (
    <div className="aviso-pagina">
      <p className="migas"><Link to="/">← Volver</Link></p>
      <h1>Aviso de privacidad para alumnos</h1>
      <Texto />
    </div>
  );
}

// Se muestra al alumno la primera vez que entra, o cuando el aviso cambia de versión
export function AceptarAviso({ onAceptado, onSalir }) {
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function aceptar() {
    setBusy(true); setErr("");
    const { error } = await supabase.rpc("aceptar_aviso", { version: AVISO_VERSION });
    setBusy(false);
    if (error) setErr("No se pudo guardar tu aceptación: " + error.message);
    else onAceptado();
  }

  return (
    <div className="aviso-pagina">
      <h1>Antes de empezar: tu privacidad</h1>
      <p className="soft">Lee cómo usamos tus datos en la plataforma. Necesitamos que lo aceptes para darte acceso.</p>
      <div className="aviso-caja" tabIndex={0} aria-label="Texto del aviso de privacidad"><Texto /></div>
      <label className="aviso-check">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        <span>Leí y acepto el aviso de privacidad. Si el alumno es menor de edad, lo acepta su madre, padre o tutor.</span>
      </label>
      {err && <p className="error" role="alert">{err}</p>}
      <div className="fila">
        <button className="btn" disabled={!ok || busy} onClick={aceptar}>{busy ? "Guardando…" : "Aceptar y entrar"}</button>
        <button className="btn ghost" onClick={onSalir}>Salir</button>
      </div>
    </div>
  );
}
