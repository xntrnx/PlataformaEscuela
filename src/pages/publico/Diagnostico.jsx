import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../../supabase";
import { ESCUELA, waLink } from "../../escuela";
import { RESPONSABLE, DOMICILIO, CORREO, CONTACTO } from "../../aviso";
import { CERTS_POR_NIVEL, certPorId, rutaInscripcion } from "../../certificaciones";
import { peso, useTarifas } from "../../tarifas";
import { Cabecera } from "./Sitio";
import { MINUTOS, NIVEL, TOTAL, Opciones, Pregunta, PorArea, calificar, guardarExamen, lecturaNueva } from "../../test-nivel";

const URGENCIAS = [["asap", "Lo antes posible", "CAL"], ["mes", "Este mes", "CAL"], ["3meses", "En los próximos 3 meses", "TIB"], ["explorando", "Solo estoy explorando", "FRI"]];
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const nuevaSesion = () => { const r = new Uint8Array(5); crypto.getRandomValues(r); return Array.from(r, (n) => ABC[n % ABC.length]).join(""); };

export default function Diagnostico() {
  const { search } = useLocation();
  const tarifas = useTarifas();
  const origen = useMemo(() => {
    // ?src=fb-enero en el enlace compartido (antes o después del #)
    const raw = new URLSearchParams(search || window.location.search).get("src") || "web";
    return raw.replace(/[^\w-]/g, "").slice(0, 24) || "web";
  }, [search]);
  const [sesion, setSesion] = useState(nuevaSesion);
  const enviados = useRef(new Set());
  const [paso, setPaso] = useState(-1); // -1 intro, 0..N-1 preguntas, N urgencia, N+1 nombre, N+2 resultado
  const [resp, setResp] = useState(() => Array(TOTAL).fill(null));
  const [urg, setUrg] = useState(null);
  const [nombre, setNombre] = useState("");
  const [acepto, setAcepto] = useState(false);
  const titulo = useRef(null);

  useEffect(() => { window.scrollTo(0, 0); titulo.current?.focus({ preventScroll: lecturaNueva(paso) }); }, [paso]);

  function registrar(p, extra = {}) {
    const k = sesion + p;
    if (enviados.current.has(k)) return;
    enviados.current.add(k);
    supabase.from("eventos").insert({ escuela: ESCUELA.codigo, sesion, paso: p, origen, ...extra }).then(() => {}, () => {});
  }

  const N = TOTAL;
  const resultado = calificar(resp);
  const { puntaje } = resultado;
  const nivel = NIVEL.find((l) => l.c === resultado.nivel);
  const total = N + 2;
  const avance = paso < 0 ? 0 : Math.min(100, Math.round((paso / total) * 100));

  const elegir = (fn, siguiente) => (i) => { fn(i); setTimeout(() => setPaso(siguiente), 200); };
  const atras = paso > 0 && paso < N + 2 && <button type="button" className="link" onClick={() => setPaso(paso - 1)}>← Atrás</button>;

  let cuerpo;
  if (paso === -1) {
    cuerpo = (
      <div className="fade">
        <p className="test-paso">Examen diagnóstico — unos {MINUTOS} minutos</p>
        <h1 ref={titulo} tabIndex={-1} style={{ fontSize: "clamp(32px,6vw,48px)", margin: "14px 0 16px" }}>¿En qué nivel de inglés <em>estás realmente?</em></h1>
        <p className="soft" style={{ fontSize: 17, maxWidth: "46ch" }}>Antes de elegir certificación, hagamos un diagnóstico rápido. {N} preguntas de gramática, vocabulario y dos lecturas, sin cronómetro. Contesta sin traductor para que el resultado te sirva. Al final ves tu nivel y a qué certificaciones puedes apuntar.</p>
        <button className="btn xl" style={{ marginTop: 18 }} onClick={() => setPaso(0)}>Comenzar test →</button>
      </div>
    );
  } else if (paso < N) {
    const responder = (i) => {
      const r = [...resp]; r[paso] = i; setResp(r);
      if (paso === 0) registrar("inicio");
      if (paso === N - 1) guardarExamen(calificar(r));
      setTimeout(() => setPaso(paso + 1), 200);
    };
    cuerpo = (
      <div className="fade" key={paso}>
        <Pregunta paso={paso} elegida={resp[paso]} onElegir={responder} tituloRef={titulo} membrete={`Examen diagnóstico · ${ESCUELA.lema}`} />
        <div className="test-acciones">{atras}<span /></div>
      </div>
    );
  } else if (paso === N) {
    cuerpo = (
      <div className="fade"><p className="test-paso">Casi terminas</p>
        <h2 ref={titulo} tabIndex={-1} style={{ fontSize: 28, margin: "12px 0 18px" }}>¿Cuándo te gustaría empezar?</h2>
        <Opciones items={URGENCIAS.map((u) => u[1])} sel={urg} onPick={elegir(setUrg, N + 1)} />
        <div className="test-acciones">{atras}<span /></div></div>
    );
  } else if (paso === N + 1) {
    const listo = nombre.trim().length > 1 && acepto;
    const ver = () => {
      if (!listo) return;
      registrar("termino", { nivel: nivel.c, puntaje, urgencia: URGENCIAS[urg][0], temperatura: URGENCIAS[urg][2] });
      setPaso(N + 2);
    };
    cuerpo = (
      <div className="fade"><p className="test-paso">Último paso</p>
        <h2 ref={titulo} tabIndex={-1} style={{ fontSize: 28, margin: "12px 0 8px" }}>¿Cómo te llamas?</h2>
        <p className="soft">Solo tu nombre, para que la escuela sepa con quién habla si decides escribirnos.</p>
        <label>Tu nombre<input type="text" autoComplete="given-name" maxLength={40} value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ver()} /></label>
        <AvisoMini />
        <label className="check"><input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} /><span>Leí y acepto el aviso de privacidad</span></label>
        <div className="test-acciones">{atras}<button className="btn" disabled={!listo} onClick={ver}>Ver mi resultado</button></div></div>
    );
  } else {
    const u = URGENCIAS[urg];
    const codigo = `[${ESCUELA.codigo}-${sesion}-${nivel.c}-${u[2]}-${origen}]`;
    const msg = `Hola, soy ${nombre.trim()}. Hice el test de nivel de ${ESCUELA.nombre}: salí nivel ${nivel.n} (${puntaje}/${N}). Quiero empezar: ${u[1].toLowerCase()}. ¿Qué opciones tienen para mí? ${codigo}`;
    const ang = Math.PI * (1 - puntaje / N);
    const extra = `nivel=${nivel.c}&sesion=${sesion}&nombre=${encodeURIComponent(nombre.trim())}`;
    cuerpo = (
      <div className="fade">
        <p className="test-paso">Tu resultado, {nombre.trim()}</p>
        <svg className="medidor" viewBox="0 0 240 132" role="img" aria-label={`Medidor de nivel: ${puntaje} de ${N}`}>
          <path d="M 20 120 A 100 100 0 0 1 87 27" fill="none" stroke="var(--medidor-1)" strokeWidth="16" strokeLinecap="round" />
          <path d="M 92 23 A 100 100 0 0 1 148 23" fill="none" stroke="var(--medidor-2)" strokeWidth="16" strokeLinecap="round" />
          <path d="M 153 27 A 100 100 0 0 1 220 120" fill="none" stroke="var(--medidor-3)" strokeWidth="16" strokeLinecap="round" />
          <line x1="120" y1="120" x2={(120 + 84 * Math.cos(ang)).toFixed(1)} y2={(120 - 84 * Math.sin(ang)).toFixed(1)} stroke="var(--tinta)" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="120" cy="120" r="7" fill="var(--tinta)" />
        </svg>
        <h1 ref={titulo} tabIndex={-1} className="resultado-nivel">{nivel.n}</h1>
        <p className="resultado-puntos">{puntaje}/{N} correctas · nivel aproximado {nivel.banda}</p>
        <PorArea areas={resultado.areas} />
        <p className="soft" style={{ fontSize: 16.5 }}>{nivel.txt}</p>
        <div className="curso-sugerido">
          <p className="eyebrow" style={{ margin: 0 }}>Certificaciones para tu nivel</p>
          <ul className="cert-chips" aria-label="Inscribirme a una de estas certificaciones">
            {CERTS_POR_NIVEL[nivel.c].map(certPorId).map((x) => (
              <li key={x.id}><Link to={`${rutaInscripcion(x)}&${extra}`} aria-label={`Inscribirme a ${x.nombre}`}>{x.nombre}</Link></li>
            ))}
          </ul>
          <p>Toca una para inscribirte. El resultado es una orientación: tu docente confirma tu nivel en la primera clase, donde también escucha cómo hablas.</p>
        </div>
        <Link to={`/contratar?${extra}`} className="btn xl wa">Inscribirme →</Link>
        <p className="hero-nota" style={{ textAlign: "center" }}>En grupo {peso(tarifas.modulo)} al mes. Ves el detalle, el contrato y pagas en línea.</p>
        <Link to={`/contratar?servicio=particular&${extra}`} className="btn ghost wa" style={{ marginTop: 6 }}>Prefiero clases 1 a 1</Link>
        <p className="hero-nota" style={{ textAlign: "center" }}>¿Dudas? <a href={waLink(msg)} target="_blank" rel="noopener noreferrer" onClick={() => registrar("whatsapp", { nivel: nivel.c, puntaje, urgencia: u[0], temperatura: u[2] })}>Escríbenos por WhatsApp</a></p>
        <div className="test-acciones" style={{ justifyContent: "center" }}>
          <Link to="/certificaciones" className="btn ghost sm">Ver todas las certificaciones</Link>
          <button className="btn ghost sm" onClick={() => { guardarExamen(null); setResp(Array(N).fill(null)); setUrg(null); setSesion(nuevaSesion()); setPaso(0); }}>Repetir el test</button>
        </div>
      </div>
    );
  }

  return (
    <div className="sitio">
      <Cabecera />
      <main className="test">
        {paso >= 0 && <div className="test-barra" aria-hidden="true"><i style={{ width: (paso >= N + 2 ? 100 : avance) + "%" }} /></div>}
        {cuerpo}
        <p className="hero-nota" style={{ marginTop: 32 }}>No guardamos tu nombre ni tus datos de contacto. Registramos de forma anónima tu nivel y tus respuestas para mejorar las clases.</p>
      </main>
    </div>
  );
}

function AvisoMini() {
  return (
    <details className="aviso-mini">
      <summary>Aviso de privacidad</summary>
      <p><b>{RESPONSABLE}</b>, con domicilio en {DOMICILIO}, es responsable del tratamiento de tus datos personales.</p>
      <p><b>Qué datos usamos.</b> Tu nombre y tu número de WhatsApp, solo si decides enviarnos tu resultado. Tus respuestas del test se registran de forma anónima, sin tu nombre ni tus datos de contacto.</p>
      <p><b>Para qué.</b> Para contactarte sobre la certificación que te recomendamos, los horarios y la inscripción. De forma secundaria, para enviarte novedades; si no quieres recibirlas, dínoslo en el mismo chat{CORREO ? " o por correo" : ""}.</p>
      <p><b>Con quién los compartimos.</b> Con nadie, salvo que una autoridad lo requiera conforme a la ley.</p>
      <p><b>Tus derechos.</b> Puedes acceder a tus datos, corregirlos, pedir que los borremos, oponerte a su uso o retirar tu consentimiento escribiendo {CONTACTO}.</p>
    </details>
  );
}
