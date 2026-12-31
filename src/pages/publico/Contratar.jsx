import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../../supabase";
import { ESCUELA, TARIFAS_POR_DEFECTO, TRANSFERENCIA, waLink } from "../../escuela";
import { AVISO_EXAMENES, CERTIFICACIONES, CERTS_POR_NIVEL, certPorId, esDeCert } from "../../certificaciones";
import { CORREO } from "../../aviso";
import { contrato, contratoATexto, CONTRATO_VERSION, DURACION_CLASE_MIN } from "../../contratos";
import { fecha, dinero } from "../../ui";
import { Cabecera, PieSitio } from "./Sitio";
import { MINUTOS, TOTAL, Pregunta, PorArea, calificar, guardarExamen, leerExamen, lecturaNueva } from "../../test-nivel";

const NIVEL_NOMBRE = { PRI: "Principiante", INT: "Intermedio", AVA: "Avanzado" };
const MODALIDAD = { presencial: "Presencial", en_linea: "En línea", mixta: "Mixta" };

// Necesidades específicas: solo para clases 1 a 1 (el examen diagnóstico es para todos)
const OBJETIVOS = ["Trabajo o ascenso", "Entrevista de trabajo", "Examen o certificación", "Viaje o mudanza", "Estudios o posgrado", "Hablar con confianza", "Otro"];
const PLAZOS = ["En menos de 1 mes", "De 1 a 3 meses", "De 3 a 6 meses", "Más de 6 meses", "Sin fecha fija"];
const CONTEXTOS = ["Juntas", "Correos", "Llamadas", "Presentaciones", "Atención a clientes", "Viajes", "Clases o estudios", "Series, música o lectura"];
const HABILIDADES = ["Conversación", "Comprensión auditiva", "Pronunciación", "Gramática", "Vocabulario de mi área", "Lectura", "Escritura"];
const AUTOEVAL = [["speaking", "Hablar"], ["listening", "Entender lo que escucho"], ["reading", "Leer"], ["writing", "Escribir"]];
const EXPERIENCIA = ["Nunca he estudiado formalmente", "Solo en la escuela", "Cursos o academias", "Aprendí por mi cuenta", "Viví o trabajé en el extranjero"];
const ESTILOS = ["Conversación libre", "Ejercicios estructurados", "Material de mi trabajo", "Videos, series y audio", "Tareas cortas diarias"];
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const FRANJAS = ["Mañana", "Tarde", "Noche"];
const DIAG_INICIAL = { objetivo: "", meta: "", plazo: "", evento: "", contextos: [], habilidades: [], dificultad: "", autoeval: {}, experiencia: "", noFunciono: "", estilos: [], dias: [], franjas: [], porSemana: "2", muestra: "", certificacion: "" };

async function errorDeFuncion(error) {
  try { const j = await error.context.json(); return j?.error || error.message; } catch { return error.message; }
}
const correoOk = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.trim());

export default function Contratar() {
  const { search } = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const sesion = /^[A-HJ-NP-Z2-9]{5}$/.test(params.get("sesion") || "") ? params.get("sesion") : null;
  // ?curso=toefl-ibt viene de los botones "Inscribirme" del sitio: salta la elección de servicio y muestra primero sus grupos
  const cert = certPorId(params.get("curso"));
  const preServicio = params.get("servicio") === "particular" ? "particular" : params.get("nivel") || cert ? "grupal" : null;
  // Examen diagnóstico: si ya lo hizo en esta pestaña no se repite
  const [examen, setExamen] = useState(leerExamen);
  const [exPaso, setExPaso] = useState(-1);
  const [exResp, setExResp] = useState(() => Array(TOTAL).fill(null));
  const nivel = examen?.nivel ?? null;

  const [servicio, setServicio] = useState(preServicio);
  const [paso, setPaso] = useState(() => (preServicio ? (leerExamen() ? 2 : 1) : 0));
  const [grupos, setGrupos] = useState(null);
  const [tarifas, setTarifas] = useState(TARIFAS_POR_DEFECTO);
  const [stripe, setStripe] = useState(false);
  const [grupoId, setGrupoId] = useState("");
  const [diag, setDiag] = useState(() => {
    if (cert) return { ...DIAG_INICIAL, certificacion: cert.nombre, objetivo: "Examen o certificación" };
    const objetivo = { business: "Trabajo o ascenso", scholar: "Estudios o posgrado" }[params.get("perfil")];
    return objetivo ? { ...DIAG_INICIAL, objetivo } : DIAG_INICIAL;
  });
  const [datos, setDatos] = useState({ nombre: params.get("nombre") || "", email: "", telefono: "", menor: false, tutor: "" });
  const [aceptoContrato, setAceptoContrato] = useState(false);
  const [aceptoAviso, setAceptoAviso] = useState(false);
  const [metodo, setMetodo] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [reserva, setReserva] = useState(null);
  const hoy = useRef(new Date().toISOString()).current;
  const titulo = useRef(null);

  useEffect(() => {
    supabase.rpc("grupos_abiertos", { esc: ESCUELA.codigo }).then(({ data }) => setGrupos(data || []), () => setGrupos([]));
    supabase.rpc("tarifas_publicas", { esc: ESCUELA.codigo }).then(({ data }) => {
      if (data?.length) setTarifas(Object.fromEntries(data.map((t) => [t.servicio, Number(t.monto)])));
    }, () => {});
    supabase.functions.invoke("inscripcion", { body: { accion: "config" } }).then(({ data }) => setStripe(Boolean(data?.stripe)), () => {});
    if (sesion) supabase.from("eventos").insert({ escuela: ESCUELA.codigo, sesion, paso: "contratar", origen: "web" }).then(() => {}, () => {});
  }, [sesion]);
  useEffect(() => { if (!metodo) setMetodo(stripe ? "tarjeta" : "transferencia"); }, [stripe, metodo]);
  useEffect(() => { window.scrollTo(0, 0); titulo.current?.focus({ preventScroll: lecturaNueva(exPaso) }); setMsg(""); }, [paso, exPaso, reserva]);

  const delNivel = (CERTS_POR_NIVEL[nivel] || []).map(certPorId);
  const buscadas = cert ? [cert] : delNivel;
  const recomendado = (g) => buscadas.some((x) => esDeCert(g.curso, x));
  const sinGrupo = Boolean(grupos) && (cert ? !grupos.some((g) => esDeCert(g.curso, cert)) : !grupos.length);
  const lista = (grupos || []).slice().sort((a, b) => Number(recomendado(b)) - Number(recomendado(a)));
  const grupo = lista.find((g) => g.id === grupoId);
  // En 1 a 1 no hay precio aquí: se registra sin pagar y se acuerda después
  const precioUnitario = servicio === "grupal" ? Number(grupo?.precio ?? tarifas.modulo) : null;
  const total = precioUnitario;

  const pasos = servicio === "particular" ? ["Servicio", "Examen", "Necesidades", "Tus datos", "Contrato", "Registro"] : ["Servicio", "Examen", "Tu grupo", "Tus datos", "Contrato", "Pago"];
  const nombrePaso = pasos[paso];
  const secciones = contrato({
    tipo: servicio, nombre: datos.nombre.trim(), email: datos.email.trim(), telefono: datos.telefono.replace(/\D/g, ""),
    tutor: datos.menor ? datos.tutor.trim() : "", grupo, precioUnitario, total, fecha: hoy,
  });

  function validar() {
    if (nombrePaso === "Examen" && !examen) return "Termina el examen diagnóstico para continuar.";
    if (nombrePaso === "Tu grupo" && !grupo) return "Elige tu grupo.";
    if (nombrePaso === "Necesidades") {
      if (!diag.objetivo) return "Elige tu objetivo principal.";
      if (diag.meta.trim().length < 15) return "Cuéntanos con un poco más de detalle qué quieres lograr.";
      if (!diag.plazo) return "Elige en cuánto tiempo lo necesitas.";
      if (!diag.habilidades.length) return "Elige al menos una habilidad que quieras priorizar.";
      if (AUTOEVAL.some(([k]) => !diag.autoeval[k])) return "Califica tu nivel en las cuatro habilidades.";
      if (!diag.dias.length || !diag.franjas.length) return "Indica tus días y horarios disponibles.";
    }
    if (nombrePaso === "Tus datos") {
      if (datos.nombre.trim().length < 2) return "Escribe el nombre completo del alumno.";
      if (!correoOk(datos.email)) return "Revisa el correo: ahí llega el acceso a la plataforma.";
      const tel = datos.telefono.replace(/\D/g, "");
      if (tel.length !== 10) return "El WhatsApp debe tener 10 dígitos.";
      if (datos.menor && datos.tutor.trim().length < 2) return "Escribe el nombre de la madre, padre o tutor que contrata.";
    }
    if (nombrePaso === "Contrato" && (!aceptoContrato || !aceptoAviso)) return "Para continuar, acepta el contrato y el aviso de privacidad.";
    return "";
  }
  const siguiente = () => { const e = validar(); if (e) return setMsg(e); setPaso(paso + 1); };
  const atras = () => setPaso(Math.max(0, paso - 1));

  async function pagar() {
    setMsg("");
    setBusy(true);
    const particular = servicio === "particular";
    const body = {
      accion: particular ? "registrar" : metodo === "tarjeta" ? "checkout" : "reservar", tipo: servicio,
      ...(particular ? { diagnostico: { ...diag, examen } } : { grupo_id: grupo?.id ?? null, total, diagnostico: { examen } }),
      nombre: datos.nombre.trim(), email: datos.email.trim(), telefono: datos.telefono.replace(/\D/g, ""), tutor: datos.menor ? datos.tutor.trim() : null,
      sesion, acepto_contrato: true, acepto_aviso: true, contrato_version: CONTRATO_VERSION, contrato_texto: contratoATexto(secciones),
    };
    const { data, error } = await supabase.functions.invoke("inscripcion", { body });
    if (error) { setBusy(false); return setMsg(await errorDeFuncion(error)); }
    if (data?.url) { window.location.href = data.url; return; }
    setBusy(false);
    setReserva({ ...data, registro: particular });
  }

  const Check = ({ items, valor, onChange, max }) => (
    <div className="chips" role="group">
      {items.map((it) => {
        const on = valor.includes(it);
        return <button type="button" key={it} className={"chip" + (on ? " si" : "")} aria-pressed={on}
          onClick={() => onChange(on ? valor.filter((x) => x !== it) : max && valor.length >= max ? valor : [...valor, it])}>{it}</button>;
      })}
    </div>
  );
  const Radio = ({ items, valor, onChange }) => (
    <div className="chips" role="radiogroup">
      {items.map((it) => <button type="button" role="radio" key={it} className={"chip" + (valor === it ? " si" : "")} aria-checked={valor === it} onClick={() => onChange(it)}>{it}</button>)}
    </div>
  );
  const d = (k) => (v) => setDiag({ ...diag, [k]: v });
  const aParticular = () => { setServicio("particular"); setMsg(""); window.scrollTo(0, 0); };
  const elegirServicio = (s) => { setServicio(s); setPaso(examen ? 2 : 1); };
  const responder = (i) => {
    const r = [...exResp]; r[exPaso] = i; setExResp(r);
    setTimeout(() => {
      if (exPaso < TOTAL - 1) return setExPaso(exPaso + 1);
      const res = calificar(r);
      guardarExamen(res); setExamen(res); setExPaso(-1);
    }, 200);
  };
  const repetirExamen = () => { guardarExamen(null); setExamen(null); setExResp(Array(TOTAL).fill(null)); setExPaso(0); };

  // ---------- Pantalla final del registro 1 a 1 (sin pago) ----------
  if (reserva?.registro) {
    const folio = String(reserva.folio || "").toUpperCase();
    return (
      <div className="sitio"><Cabecera />
        <main className="test" style={{ maxWidth: 760 }}>
          <p className="test-paso">Registro recibido · Folio {folio}</p>
          <h1 ref={titulo} tabIndex={-1} style={{ fontSize: "clamp(30px,5vw,44px)", margin: "12px 0 14px" }}>Listo, <em>ya quedaste registrado</em></h1>
          <p className="soft">No se te cobró nada. La escuela revisa tu diagnóstico y te contacta por WhatsApp para acordar tus clases y el precio según lo que necesitas.</p>
          <div className="curso-sugerido">
            <h3>Tu acceso a la plataforma</h3>
            <p>Si es tu primera vez, en unos minutos llega a <b>{datos.email.trim()}</b> un correo para crear tu contraseña (revisa también spam). Si no llega o ya tenías cuenta, la escuela te ayuda a entrar cuando te contacte.</p>
          </div>
          <div className="hero-acciones">
            <a className="btn" href={waLink(`Hola, soy ${datos.nombre.trim()}. Me registré en clases 1 a 1 (folio ${folio}) y quiero acordar mi plan.`)} target="_blank" rel="noopener noreferrer">Escribir a la escuela por WhatsApp</a>
            <button className="btn ghost" onClick={() => window.print()}>Imprimir mi contrato</button>
          </div>
          <ContratoImprimible secciones={secciones} />
        </main><PieSitio /></div>
    );
  }

  // ---------- Pantalla final cuando se reservó por transferencia ----------
  if (reserva) {
    const folio = String(reserva.folio || "").toUpperCase();
    const hayBanco = TRANSFERENCIA.clabe && TRANSFERENCIA.banco;
    return (
      <div className="sitio"><Cabecera />
        <main className="test" style={{ maxWidth: 760 }}>
          <p className="test-paso">Contratación registrada · Folio {folio}</p>
          <h1 ref={titulo} tabIndex={-1} style={{ fontSize: "clamp(30px,5vw,44px)", margin: "12px 0 14px" }}>Solo falta tu <em>transferencia</em></h1>
          <p className="soft">Tu contrato quedó aceptado y apartamos tu lugar. En cuanto la escuela confirme tu pago, te llega al correo {datos.email.trim()} el acceso a la plataforma.</p>
          <div className="curso-sugerido">
            <p className="eyebrow" style={{ margin: 0 }}>Monto a transferir</p>
            <h3 style={{ fontSize: 30 }}>{dinero(total)}</h3>
            {hayBanco ? (
              <dl className="banco"><dt>Banco</dt><dd>{TRANSFERENCIA.banco}</dd><dt>Titular</dt><dd>{TRANSFERENCIA.titular}</dd><dt>CLABE</dt><dd><code>{TRANSFERENCIA.clabe}</code></dd><dt>Concepto</dt><dd><code>{folio}</code></dd></dl>
            ) : <p>La escuela te enviará los datos bancarios a tu correo o WhatsApp. Usa como concepto el folio <code>{folio}</code>.</p>}
          </div>
          <p className="soft">Cuando transfieras, envía tu comprobante con el folio {folio} {CORREO ? `a ${CORREO} o ` : ""}por WhatsApp.</p>
          <div className="hero-acciones">
            <a className="btn" href={waLink(`Hola, ya hice mi transferencia. Folio ${folio}, ${datos.nombre.trim()}. Adjunto comprobante.`)} target="_blank" rel="noopener noreferrer">Enviar comprobante por WhatsApp</a>
            <button className="btn ghost" onClick={() => window.print()}>Imprimir mi contrato</button>
          </div>
          <ContratoImprimible secciones={secciones} />
        </main><PieSitio /></div>
    );
  }

  return (
    <div className="sitio">
      <Cabecera />
      <main className="test" style={{ maxWidth: 820 }}>
        {/* durante el examen se ocultan los pasos para no distraer */}
        {!(nombrePaso === "Examen" && !examen && exPaso >= 0) && (
          <ol className="pasos-embudo" aria-label="Pasos de la contratación">
            {pasos.map((p, i) => <li key={p} className={i === paso ? "actual" : i < paso ? "hecho" : ""} aria-current={i === paso ? "step" : undefined}>{p}</li>)}
          </ol>
        )}

        {nombrePaso === "Servicio" && (
          <section className="fade">
            <p className="test-paso">Contratación</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">¿Cómo quieres aprender?</h1>
            {nivel && <p className="soft">Tu examen dio nivel <b>{NIVEL_NOMBRE[nivel]}</b>. Puedes apuntar a: {delNivel.map((x) => x.nombre).join(", ")}.</p>}
            <div className="servicios">
              <button type="button" className={"servicio" + (servicio === "grupal" ? " si" : "")} onClick={() => elegirServicio("grupal")}>
                <span className="eyebrow">Preparación en grupo</span>
                <b>{dinero(tarifas.modulo)} <small>por mes</small></b>
                <span>Clases en grupo enfocadas en tu certificación, materiales en PDF, tareas con retroalimentación, práctica de examen y avance visible en la plataforma.</span>
                <span className="servicio-cta">Elegir grupo →</span>
              </button>
              <button type="button" className={"servicio" + (servicio === "particular" ? " si" : "")} onClick={() => elegirServicio("particular")}>
                <span className="eyebrow">Clases 1 a 1</span>
                <b>A tu medida <small>sesiones de {DURACION_CLASE_MIN} min</small></b>
                <span>Un profesor altamente capacitado solo para ti. Además del examen, nos cuentas a fondo qué necesitas. Te registras sin pagar y el precio se acuerda contigo según tus objetivos.</span>
                <span className="servicio-cta">Elegir clases 1 a 1 →</span>
              </button>
            </div>
            {!examen && <p className="hero-nota">En los dos casos empiezas con un examen diagnóstico de unos {MINUTOS} minutos.</p>}
          </section>
        )}

        {nombrePaso === "Examen" && (
          <section className="fade">
            {examen ? (
              <>
                <p className="test-paso">Examen diagnóstico terminado</p>
                <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Tu nivel: {NIVEL_NOMBRE[examen.nivel]}</h1>
                <p className="soft">{examen.puntaje}/{examen.total} correctas · nivel aproximado {examen.banda}. Tu docente lo confirma en la primera clase.</p>
                <PorArea areas={examen.areas} />
                <button type="button" className="link" onClick={repetirExamen}>Repetir el examen</button>
              </>
            ) : exPaso < 0 ? (
              <>
                <p className="test-paso">Examen diagnóstico — unos {MINUTOS} minutos</p>
                <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Antes, ubiquemos tu nivel</h1>
                <p className="soft">{TOTAL} preguntas de gramática, vocabulario y dos lecturas, sin cronómetro. Contesta sin traductor: sirve para ubicarte y preparar tus clases, no para aprobarte o reprobarte.</p>
                {servicio === "grupal" && sinGrupo && (
                  <div className="curso-sugerido"><h3>{cert ? `Todavía no hay un grupo abierto de ${cert.nombre}` : "Por ahora no hay grupos con inscripción abierta"}</h3>
                    <p>Puedes prepararte desde ya en clases 1 a 1, o escribirnos para avisarte cuando abra un grupo.</p>
                    <div className="hero-acciones" style={{ marginTop: 14 }}>
                      <button type="button" className="btn ghost" onClick={aParticular}>Prepararme 1 a 1</button>
                      <a className="btn ghost" href={waLink(cert ? `Hola, quiero que me avisen cuando abran un grupo de preparación para ${cert.nombre}.` : "Hola, quiero que me avisen cuando abran un grupo nuevo.")} target="_blank" rel="noopener noreferrer">Avisarme</a>
                    </div></div>
                )}
                <div><button type="button" className="link" onClick={atras}>← Cambiar de servicio</button></div>
                <button type="button" className="btn xl" style={{ marginTop: 10 }} onClick={() => setExPaso(exResp.every((x) => x === null) ? 0 : exResp.findIndex((x) => x === null))}>Comenzar examen →</button>
              </>
            ) : (
              <div key={exPaso}>
                <div className="test-barra" aria-hidden="true"><i style={{ width: `${Math.round((exPaso / TOTAL) * 100)}%` }} /></div>
                <Pregunta paso={exPaso} elegida={exResp[exPaso]} onElegir={responder} tituloRef={titulo} membrete="Examen diagnóstico" />
                <div className="test-acciones"><button type="button" className="link" onClick={() => setExPaso(exPaso - 1)}>← Atrás</button></div>
              </div>
            )}
          </section>
        )}

        {nombrePaso === "Tu grupo" && (
          <section className="fade">
            <p className="test-paso">Preparación en grupo · {dinero(tarifas.modulo)} por mes</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Elige tu grupo</h1>
            {cert && <p className="soft">Tu certificación: <b>{cert.nombre}</b>. <button type="button" className="link" onClick={aParticular}>Prefiero prepararla 1 a 1</button></p>}
            <ul className="incluye">
              <li>1 mes (4 semanas) de clases en grupo</li><li>Materiales y hojas de trabajo en PDF en la plataforma</li>
              <li>Tareas escritas y orales con retroalimentación</li><li>Práctica de examen y avance visible</li>
            </ul>
            {grupos === null && <p className="hero-nota">Cargando grupos…</p>}
            {sinGrupo && (
              <div className="curso-sugerido"><h3>{cert ? `Todavía no hay un grupo abierto de ${cert.nombre}` : "Por ahora no hay grupos con inscripción abierta"}</h3>
                <p>Puedes prepararte desde ya en clases 1 a 1, o escribirnos para avisarte cuando abra un grupo.</p>
                <div className="hero-acciones" style={{ marginTop: 14 }}>
                  <button type="button" className="btn" onClick={aParticular}>Prepararme 1 a 1</button>
                  <a className="btn ghost" href={waLink(cert ? `Hola, quiero que me avisen cuando abran un grupo de preparación para ${cert.nombre}.` : "Hola, quiero que me avisen cuando abran un grupo nuevo.")} target="_blank" rel="noopener noreferrer">Avisarme del próximo grupo</a>
                </div></div>
            )}
            {cert && sinGrupo && lista.length > 0 && <h3>Otros grupos abiertos</h3>}
            <fieldset className="grupos-elegir">
              <legend className="oculto">Grupos disponibles</legend>
              {lista.map((g) => (
                <label key={g.id} className={"grupo-op" + (grupoId === g.id ? " si" : "") + (g.lugares === 0 ? " lleno" : "")}>
                  <input type="radio" name="grupo" checked={grupoId === g.id} disabled={g.lugares === 0} onChange={() => setGrupoId(g.id)} />
                  <span className="grupo-op-texto">
                    {recomendado(g) && <span className="eyebrow" style={{ margin: 0 }}>{cert ? "La certificación que elegiste" : "Recomendado por tu examen"}</span>}
                    <b>{g.curso} · {g.nombre}</b>
                    <small>{[g.horario, MODALIDAD[g.modalidad], g.inicio ? `Inicia ${fecha(g.inicio)}` : "Inicio por confirmar", g.lugares != null ? (g.lugares === 0 ? "Sin lugares" : g.lugares === 1 ? "Último lugar" : `${g.lugares} lugares`) : ""].filter(Boolean).join(" · ")}</small>
                  </span>
                  <span className="grupo-op-precio">{dinero(g.precio)}</span>
                </label>
              ))}
            </fieldset>
          </section>
        )}

        {nombrePaso === "Necesidades" && (
          <section className="fade diagnostico">
            <p className="test-paso">Clases 1 a 1 · Tus necesidades</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Cuéntanos a fondo qué necesitas</h1>
            <p className="soft">Con tus respuestas, tu profesor diseña una estrategia pedagógica solo para ti. Toma unos 5 minutos.{nivel && <> Tu examen dio nivel <b>{NIVEL_NOMBRE[nivel]}</b>.</>}</p>
            <div className="pregunta"><h3>1. ¿Cuál es tu objetivo principal?</h3><Radio items={OBJETIVOS} valor={diag.objetivo} onChange={d("objetivo")} />
              <label>Descríbelo con tus palabras: ¿qué quieres poder hacer en inglés?<textarea rows={3} value={diag.meta} onChange={(e) => d("meta")(e.target.value)} maxLength={800} placeholder="Ej. Presentar resultados trimestrales a mi jefe en Estados Unidos sin leer mis notas" /></label>
              <label>¿Vas por alguna certificación?<select value={diag.certificacion} onChange={(e) => d("certificacion")(e.target.value)}>
                <option value="">No, o todavía no sé cuál</option>
                {CERTIFICACIONES.map((x) => <option key={x.id} value={x.nombre}>{x.nombre}</option>)}
              </select></label></div>
            <div className="pregunta"><h3>2. ¿Para cuándo lo necesitas?</h3><Radio items={PLAZOS} valor={diag.plazo} onChange={d("plazo")} />
              <label>¿Hay una fecha o evento concreto? (opcional)<input value={diag.evento} onChange={(e) => d("evento")(e.target.value)} maxLength={200} placeholder="Ej. Entrevista el 15 de febrero, examen TOEFL en marzo" /></label></div>
            <div className="pregunta"><h3>3. ¿Dónde vas a usar el inglés?</h3><Check items={CONTEXTOS} valor={diag.contextos} onChange={d("contextos")} /></div>
            <div className="pregunta"><h3>4. ¿Qué habilidades quieres priorizar? <small>(hasta 3)</small></h3><Check items={HABILIDADES} valor={diag.habilidades} onChange={d("habilidades")} max={3} />
              <label>¿Qué es lo que más se te dificulta hoy?<textarea rows={2} value={diag.dificultad} onChange={(e) => d("dificultad")(e.target.value)} maxLength={600} placeholder="Ej. Entiendo pero me bloqueo al responder rápido" /></label></div>
            <div className="pregunta"><h3>5. ¿Cómo calificas tu nivel? <small>(1 = muy bajo, 5 = muy alto)</small></h3>
              {AUTOEVAL.map(([k, t]) => (
                <div className="escala" key={k}><span>{t}</span>
                  <div role="radiogroup" aria-label={t}>{[1, 2, 3, 4, 5].map((n) => <button type="button" role="radio" key={n} aria-checked={diag.autoeval[k] === n} className={"chip num" + (diag.autoeval[k] === n ? " si" : "")} onClick={() => setDiag({ ...diag, autoeval: { ...diag.autoeval, [k]: n } })}>{n}</button>)}</div>
                </div>
              ))}</div>
            <div className="pregunta"><h3>6. ¿Cómo has estudiado inglés antes?</h3><Radio items={EXPERIENCIA} valor={diag.experiencia} onChange={d("experiencia")} />
              <label>¿Qué no te funcionó? (opcional)<textarea rows={2} value={diag.noFunciono} onChange={(e) => d("noFunciono")(e.target.value)} maxLength={600} /></label></div>
            <div className="pregunta"><h3>7. ¿Cómo aprendes mejor?</h3><Check items={ESTILOS} valor={diag.estilos} onChange={d("estilos")} /></div>
            <div className="pregunta"><h3>8. ¿Cuándo puedes tomar clase?</h3><Check items={DIAS} valor={diag.dias} onChange={d("dias")} /><Check items={FRANJAS} valor={diag.franjas} onChange={d("franjas")} />
              <label>Clases por semana<select value={diag.porSemana} onChange={(e) => d("porSemana")(e.target.value)}><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label></div>
            <div className="pregunta"><h3>9. Muestra escrita <small>(opcional, nos ayuda mucho)</small></h3>
              <label>In English: why do you want to improve your English? (3–5 sentences)<textarea rows={4} value={diag.muestra} onChange={(e) => d("muestra")(e.target.value)} maxLength={1500} placeholder="Si no puedes, escríbelo en español." /></label></div>
          </section>
        )}

        {nombrePaso === "Tus datos" && (
          <section className="fade datos">
            <p className="test-paso">Tus datos</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">¿Quién va a tomar las clases?</h1>
            <div className="form-grid">
              <label className="span2">Nombre completo del alumno<input value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} autoComplete="name" maxLength={80} /></label>
              <label>Correo (ahí llega el acceso)<input type="email" value={datos.email} onChange={(e) => setDatos({ ...datos, email: e.target.value })} autoComplete="email" maxLength={200} /></label>
              <label>WhatsApp (10 dígitos)<input type="tel" inputMode="numeric" value={datos.telefono} onChange={(e) => setDatos({ ...datos, telefono: e.target.value })} autoComplete="tel-national" placeholder="5512345678" /></label>
            </div>
            <label className="check"><input type="checkbox" checked={datos.menor} onChange={(e) => setDatos({ ...datos, menor: e.target.checked })} /><span>El alumno es menor de edad</span></label>
            {datos.menor && <label>Nombre completo de la madre, padre o tutor que contrata<input value={datos.tutor} onChange={(e) => setDatos({ ...datos, tutor: e.target.value })} maxLength={80} /></label>}
          </section>
        )}

        {nombrePaso === "Contrato" && (
          <section className="fade">
            <p className="test-paso">Contrato</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Revisa tu contrato</h1>
            <p className="soft">Contrato de prestación de servicios educativos de lengua extranjera (inglés). Puedes imprimirlo o guardarlo como PDF.</p>
            <p className="nota-legal">{AVISO_EXAMENES}</p>
            <div className="contrato-caja" tabIndex={0} aria-label="Texto del contrato"><ContratoTexto secciones={secciones} /></div>
            <button type="button" className="link" onClick={() => window.print()}>Imprimir o guardar como PDF</button>
            <label className="check"><input type="checkbox" checked={aceptoContrato} onChange={(e) => setAceptoContrato(e.target.checked)} /><span>Leí y acepto el contrato de prestación de servicios educativos.</span></label>
            <label className="check"><input type="checkbox" checked={aceptoAviso} onChange={(e) => setAceptoAviso(e.target.checked)} /><span>Leí y acepto el <Link to="/aviso" target="_blank">aviso de privacidad para alumnos</Link>.</span></label>
            <ContratoImprimible secciones={secciones} />
          </section>
        )}

        {nombrePaso === "Registro" && (
          <section className="fade">
            <p className="test-paso">Registro</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Confirma tu registro</h1>
            <div className="resumen">
              <div><small>Servicio</small><b>Clases particulares 1 a 1</b></div>
              <div><small>Alumno</small><b>{datos.nombre}</b><span>{datos.email}</span></div>
              <div><small>Precio</small><b className="total">Por acordar</b></div>
            </div>
            <p className="soft">Hoy no pagas nada. Creamos tu cuenta, la escuela te contacta y acuerdan juntos cuántas clases, en qué horario y a qué precio.</p>
          </section>
        )}

        {nombrePaso === "Pago" && (
          <section className="fade">
            <p className="test-paso">Pago</p>
            <h1 ref={titulo} tabIndex={-1} className="embudo-h1">Confirma y paga</h1>
            <div className="resumen">
              <div><small>Servicio</small><b>{grupo?.curso} · {grupo?.nombre}</b></div>
              <div><small>Alumno</small><b>{datos.nombre}</b><span>{datos.email}</span></div>
              <div><small>Total</small><b className="total">{dinero(total)}</b></div>
            </div>
            <fieldset className="grupos-elegir">
              <legend>Forma de pago</legend>
              <label className={"grupo-op" + (metodo === "tarjeta" ? " si" : "") + (!stripe ? " lleno" : "")}>
                <input type="radio" name="metodo" checked={metodo === "tarjeta"} disabled={!stripe} onChange={() => setMetodo("tarjeta")} />
                <span className="grupo-op-texto"><b>Tarjeta u OXXO</b><small>{stripe ? "Pago seguro con Stripe. Con tarjeta tu lugar se confirma al instante." : "Muy pronto disponible."}</small></span>
              </label>
              <label className={"grupo-op" + (metodo === "transferencia" ? " si" : "")}>
                <input type="radio" name="metodo" checked={metodo === "transferencia"} onChange={() => setMetodo("transferencia")} />
                <span className="grupo-op-texto"><b>Transferencia bancaria</b><small>Te damos los datos y un folio; tu lugar se confirma al recibir el pago.</small></span>
              </label>
            </fieldset>
          </section>
        )}

        {msg && <p className="error" role="alert">{msg}</p>}
        {paso > 0 && !(nombrePaso === "Examen" && !examen) && (
          <div className="resumen-pago">
            <button type="button" className="btn ghost" onClick={atras} disabled={busy}>← Atrás</button>
            <div style={{ textAlign: "right" }}><small>{servicio === "grupal" ? "Total" : "Precio"}</small><b>{servicio !== "grupal" ? "Por acordar" : !grupo ? "—" : dinero(total)}</b></div>
            {nombrePaso === "Registro"
              ? <button className="btn xl" onClick={pagar} disabled={busy}>{busy ? "Registrando…" : "Registrarme"}</button>
              : nombrePaso === "Pago"
              ? <button className="btn xl" onClick={pagar} disabled={busy}>{busy ? "Procesando…" : metodo === "tarjeta" ? "Pagar e inscribirme" : "Contratar y ver datos de pago"}</button>
              : <button className="btn xl" onClick={siguiente}>Continuar</button>}
          </div>
        )}
        <p className="hero-nota">¿Tienes dudas antes de contratar? <a href={waLink("Hola, tengo una duda antes de contratar.")} target="_blank" rel="noopener noreferrer">Escríbenos</a>.</p>
      </main>
      <PieSitio />
    </div>
  );
}

function ContratoTexto({ secciones }) {
  return secciones.map(([t, ps]) => (
    <section key={t}><h3>{t}</h3>{ps.map((p, i) => <p key={i}>{p}</p>)}</section>
  ));
}
// Copia oculta en pantalla que solo aparece al imprimir
function ContratoImprimible({ secciones }) {
  return <div className="contrato-imprimible" aria-hidden="true"><h1>Contrato de prestación de servicios educativos</h1><ContratoTexto secciones={secciones} /></div>;
}
