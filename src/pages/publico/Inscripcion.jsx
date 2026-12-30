import { Link } from "react-router-dom";
import { waLink } from "../../escuela";
import { Cabecera, PieSitio } from "./Sitio";

// Regreso desde Stripe. El proceso de inscripción vive en Contratar.jsx.
export function Gracias() {
  return (
    <div className="sitio">
      <Cabecera />
      <main className="test">
        <p className="test-paso">Inscripción</p>
        <h1 style={{ fontSize: "clamp(30px,5vw,44px)", margin: "12px 0 14px" }}>¡Gracias! <em>Ya casi empiezas</em></h1>
        <div className="pasos-gracias">
          <div><b>Si pagaste con tarjeta</b><p>Tu inscripción quedó confirmada. En unos minutos te llega un correo para crear tu contraseña y entrar a la plataforma.</p></div>
          <div><b>Si elegiste OXXO</b><p>Paga tu ficha en tienda antes de que venza. En cuanto se confirme el pago te llega el correo de acceso.</p></div>
          <div><b>¿No te llegó el correo?</b><p>Revisa spam o promociones. Si en un rato no aparece, escríbenos.</p></div>
        </div>
        <div className="hero-acciones" style={{ marginTop: 22 }}>
          <Link to="/entrar/alumnos" className="btn">Ir al acceso de alumnos</Link>
          <a className="btn ghost" href={waLink("Hola, ya pagué mi inscripción y quiero confirmar mi acceso.")} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
        </div>
      </main>
      <PieSitio />
    </div>
  );
}
