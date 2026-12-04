import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../../supabase";
import { ESCUELA, waLink } from "../../escuela";
import { useLoad, fecha, dinero } from "../../ui";
import { Cabecera, PieSitio } from "./Portada";

const NIVEL_A_CURSO = { PRI: "Básico", INT: "Intermedio", AVA: "Avanzado" };

async function errorDeFuncion(error) {
  try { const j = await error.context.json(); return j?.error || error.message; } catch { return error.message; }
}

export default function Inscripcion() {
  const { search } = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const nivel = params.get("nivel");
  const sesion = params.get("sesion");
  const { data: grupos, error: errG, loading } = useLoad(async () => {
    const { data, error } = await supabase.rpc("grupos_abiertos", { esc: ESCUELA.codigo });
    if (error) throw new Error(error.message);
    return data || [];
  }, []);
  const [grupoId, setGrupoId] = useState("");
  const [f, setF] = useState({ nombre: params.get("nombre") || "", email: "", telefono: "" });
  const [acepto, setAcepto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sinPagos, setSinPagos] = useState(false);

  const recomendado = (g) => nivel && NIVEL_A_CURSO[nivel] && g.curso.toLowerCase().startsWith(NIVEL_A_CURSO[nivel].toLowerCase());
  const lista = (grupos || []).slice().sort((a, b) => Number(recomendado(b)) - Number(recomendado(a)));
  const elegido = lista.find((g) => g.id === grupoId);
  const lleno = (g) => g.lugares === 0;

  async function pagar(e) {
    e.preventDefault();
    setMsg(""); setSinPagos(false);
    if (!elegido) return setMsg("Elige tu grupo.");
    if (f.nombre.trim().length < 2) return setMsg("Escribe tu nombre completo.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return setMsg("Revisa tu correo: ahí te llegará el acceso a la plataforma.");
    const tel = f.telefono.replace(/\D/g, "");
    if (tel && tel.length !== 10) return setMsg("Tu WhatsApp debe tener 10 dígitos.");
    if (!acepto) return setMsg("Acepta el aviso de privacidad para continuar.");
    setBusy(true);
    const { data, error } = await supabase.functions.invoke("inscripcion", {
      body: { accion: "checkout", grupo_id: elegido.id, nombre: f.nombre.trim(), email: f.email.trim(), telefono: tel, sesion, acepto: true },
    });
    if (error) {
      const m = await errorDeFuncion(error);
      setBusy(false);
      if (m === "pagos_no_configurados") return setSinPagos(true);
      return setMsg(m);
    }
    window.location.href = data.url;
  }

  const textoWa = elegido
    ? `Hola, quiero inscribirme en ${elegido.curso} · ${elegido.nombre}. Soy ${f.nombre.trim() || "…"}${f.email.trim() ? ", mi correo es " + f.email.trim() : ""}.${sesion ? ` [${ESCUELA.codigo}-${sesion}]` : ""}`
    : "Hola, quiero inscribirme a un curso de inglés.";

  return (
    <div className="sitio">
      <Cabecera />
      <main className="test" style={{ maxWidth: 760 }}>
        <p className="test-paso">Inscripción</p>
        <h1 style={{ fontSize: "clamp(30px,5vw,44px)", margin: "12px 0 10px" }}>Aparta tu lugar</h1>
        <p style={{ color: "var(--crema-2)", maxWidth: "56ch" }}>Elige tu grupo, paga en línea con tarjeta u OXXO y recibe en tu correo el acceso a la plataforma.
          {!sesion && <> ¿No sabes tu nivel? <Link to="/diagnostico" style={{ color: "var(--oro-2)" }}>Haz primero el test</Link>.</>}</p>

        {loading && !grupos && <p className="hero-nota">Cargando grupos…</p>}
        {errG && <p className="error">{errG}</p>}
        {grupos && !lista.length && (
          <div className="curso-sugerido">
            <h3>Por ahora no hay grupos con inscripción en línea</h3>
            <p>Escríbenos y te avisamos de los próximos grupos.</p>
            <a className="btn" style={{ marginTop: 14 }} href={waLink(textoWa)} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
          </div>
        )}

        {lista.length > 0 && (
          <form onSubmit={pagar} noValidate>
            <fieldset className="grupos-elegir">
              <legend>1. Elige tu grupo</legend>
              {lista.map((g) => (
                <label key={g.id} className={"grupo-op" + (grupoId === g.id ? " si" : "") + (lleno(g) ? " lleno" : "")}>
                  <input type="radio" name="grupo" value={g.id} checked={grupoId === g.id} disabled={lleno(g)} onChange={() => setGrupoId(g.id)} />
                  <span className="grupo-op-texto">
                    {recomendado(g) && <span className="eyebrow" style={{ margin: 0 }}>Recomendado por tu test</span>}
                    <b>{g.curso} · {g.nombre}</b>
                    <small>{g.inicio ? `Inicia ${fecha(g.inicio)}` : "Fecha de inicio por confirmar"}{g.lugares != null && ` · ${lleno(g) ? "Sin lugares" : g.lugares === 1 ? "Último lugar" : `${g.lugares} lugares`}`}</small>
                  </span>
                  <span className="grupo-op-precio">{dinero(g.precio)}</span>
                </label>
              ))}
            </fieldset>

            <fieldset className="datos">
              <legend>2. Tus datos</legend>
              <div className="form-grid">
                <label className="span2">Nombre completo<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} autoComplete="name" maxLength={80} /></label>
                <label>Correo (ahí llega tu acceso)<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" maxLength={200} /></label>
                <label>WhatsApp (10 dígitos)<input type="tel" inputMode="numeric" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} autoComplete="tel-national" placeholder="5512345678" /></label>
              </div>
              <label className="check"><input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
                <span>Leí y acepto el <Link to="/aviso" target="_blank" style={{ color: "var(--oro-2)" }}>aviso de privacidad para alumnos</Link></span></label>
            </fieldset>

            {msg && <p className="error" role="alert">{msg}</p>}
            {sinPagos && (
              <div className="curso-sugerido" role="status">
                <h3>El pago en línea todavía no está activo</h3>
                <p>Mándanos tus datos por WhatsApp y te inscribimos con transferencia o efectivo.</p>
                <a className="btn" style={{ marginTop: 14 }} href={waLink(textoWa)} target="_blank" rel="noopener noreferrer">Inscribirme por WhatsApp</a>
              </div>
            )}
            <div className="resumen-pago">
              <div><small>Total a pagar</small><b>{elegido ? dinero(elegido.precio) : "—"}</b></div>
              <button className="btn xl" disabled={busy}>{busy ? "Abriendo pago seguro…" : "Pagar e inscribirme"}</button>
            </div>
            <p className="hero-nota">Pago seguro con Stripe: tarjeta de crédito o débito, o efectivo en OXXO. Con OXXO tu lugar se confirma cuando pagas en tienda.</p>
          </form>
        )}
      </main>
      <PieSitio />
    </div>
  );
}

export function Gracias() {
  return (
    <div className="sitio">
      <Cabecera />
      <main className="test">
        <p className="test-paso">Inscripción</p>
        <h1 style={{ fontSize: "clamp(30px,5vw,44px)", margin: "12px 0 14px" }}>¡Gracias! <em style={{ color: "var(--oro-2)" }}>Ya casi empiezas</em></h1>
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
