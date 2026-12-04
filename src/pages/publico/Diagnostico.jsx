import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "../../supabase";
import { ESCUELA, waLink } from "../../escuela";
import { RESPONSABLE, DOMICILIO, CORREO } from "../../aviso";
import { Cabecera } from "./Portada";

// Preguntas del test de ubicación de englishwithbeatriz.com
const LECTURA = "Ana works at a small marketing company in Mexico City. Every morning, she checks her emails before the rest of the team arrives. Last month, she was asked to lead a project for a new client. She felt nervous at first, but her team was very supportive. Now, she is much more confident in her role.";
const S1 = "Sección 1 — Gramática y estructuras", S2 = "Sección 2 — Vocabulario en contexto", S3 = "Sección 3 — Comprensión de lectura";
const PREGUNTAS = [
  { s: S1, q: "My sister ___ in Mexico City.", o: ["lives", "live", "living", "lived"], a: 0 },
  { s: S1, q: "There ___ two books on the table.", o: ["is", "are", "be", "being"], a: 1 },
  { s: S1, q: "One mouse, two ___.", o: ["mouses", "mouse", "mice", "mices"], a: 2 },
  { s: S1, q: "If it rains tomorrow, we ___ the picnic.", o: ["cancel", "canceled", "are cancel", "will cancel"], a: 3 },
  { s: S1, q: "She's been working here ___ 2019.", o: ["since", "for", "from", "at"], a: 0 },
  { s: S1, q: "If I ___ known about the meeting, I would have attended.", o: ["have", "had", "would have", "has"], a: 1 },
  { s: S1, q: "The bridge ___ in 1930.", o: ["built", "has build", "was built", "is building"], a: 2 },
  { s: S2, q: "Could you turn ___ the volume? It's too loud.", o: ["off", "over", "up", "down"], a: 3 },
  { s: S2, q: "I wish I ___ more time to study.", o: ["had", "have", "would have", "has"], a: 0 },
  { s: S2, q: "She's very ___ about her new job — she can't stop talking about it.", o: ["bored", "excited", "tired", "worried"], a: 1 },
  { s: S2, q: "After the long meeting, he was completely ___ and needed a coffee.", o: ["thrilled", "curious", "exhausted", "relaxed"], a: 2 },
  { s: S3, lectura: true, q: "What is Ana's job related to?", o: ["Teaching", "Engineering", "Design", "Marketing"], a: 3 },
  { s: S3, lectura: true, q: "What happened last month?", o: ["She was asked to lead a project", "She quit her job", "She moved to a new city", "She changed her email"], a: 0 },
  { s: S3, lectura: true, q: "How does Ana feel now?", o: ["Nervous", "More confident", "Confused", "Indifferent"], a: 1 },
];
const OBJETIVOS = [["trabajo", "Trabajo o entrevistas"], ["viajes", "Viajar"], ["examen", "Un examen o certificación"], ["confianza", "Hablar con confianza"], ["estudios", "Estudios o posgrado"]];
const URGENCIAS = [["asap", "Lo antes posible", "CAL"], ["mes", "Este mes", "CAL"], ["3meses", "En los próximos 3 meses", "TIB"], ["explorando", "Solo estoy explorando", "FRI"]];
const NIVEL = [
  { max: 4, n: "Principiante", c: "PRI", curso: "Nivel Básico", desde: "Básico 1", txt: "Estás construyendo las bases. Con un programa enfocado en fundamentos y práctica constante, en pocas semanas vas a notar la diferencia al hablar.", desc: "Bases sólidas de gramática, vocabulario esencial y tus primeras conversaciones reales, a tu ritmo y sin miedo a equivocarte." },
  { max: 9, n: "Intermedio", c: "INT", curso: "Nivel Intermedio", desde: "Intermedio 1", txt: "Ya tienes bases sólidas. Te conviene un programa que te empuje a ganar fluidez y naturalidad en conversaciones reales.", desc: "Práctica constante de conversación para romper el bloqueo de “entiendo pero no hablo” y ganar naturalidad en situaciones cotidianas." },
  { max: 14, n: "Avanzado", c: "AVA", curso: "Nivel Avanzado", desde: "Avanzado 1", txt: "Tu nivel es alto. Lo que buscas ahora es pulir matices, fluidez y confianza en contextos exigentes: profesional, exámenes, negociación.", desc: "Perfecciona matices, fluidez y confianza para contextos exigentes: entrevistas, negociación, presentaciones y exámenes." },
];
const LETRAS = ["A", "B", "C", "D", "E"];
const ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const nuevaSesion = () => { const r = new Uint8Array(5); crypto.getRandomValues(r); return Array.from(r, (n) => ABC[n % ABC.length]).join(""); };

export default function Diagnostico() {
  const { search } = useLocation();
  const origen = useMemo(() => {
    // ?src=fb-enero en el enlace compartido (antes o después del #)
    const raw = new URLSearchParams(search || window.location.search).get("src") || "web";
    return raw.replace(/[^\w-]/g, "").slice(0, 24) || "web";
  }, [search]);
  const [sesion, setSesion] = useState(nuevaSesion);
  const enviados = useRef(new Set());
  const [paso, setPaso] = useState(-1); // -1 intro, 0..13 preguntas, 14 objetivo, 15 urgencia, 16 nombre, 17 resultado
  const [resp, setResp] = useState(Array(PREGUNTAS.length).fill(null));
  const [obj, setObj] = useState(null);
  const [urg, setUrg] = useState(null);
  const [nombre, setNombre] = useState("");
  const [acepto, setAcepto] = useState(false);
  const titulo = useRef(null);

  useEffect(() => { window.scrollTo(0, 0); titulo.current?.focus(); }, [paso]);

  function registrar(p, extra = {}) {
    const k = sesion + p;
    if (enviados.current.has(k)) return;
    enviados.current.add(k);
    supabase.from("eventos").insert({ escuela: ESCUELA.codigo, sesion, paso: p, origen, ...extra }).then(() => {}, () => {});
  }

  const N = PREGUNTAS.length;
  const puntaje = resp.reduce((s, r, i) => s + (r === PREGUNTAS[i].a ? 1 : 0), 0);
  const nivel = NIVEL.find((l) => puntaje <= l.max);
  const total = N + 3;
  const avance = paso < 0 ? 0 : Math.min(100, Math.round((paso / total) * 100));

  const elegir = (fn, siguiente) => (i) => { fn(i); setTimeout(() => setPaso(siguiente), 200); };
  const Opciones = ({ items, sel, onPick }) => (
    <div className="opciones" role="group">
      {items.map((t, i) => <button type="button" key={t} className="opcion" aria-pressed={sel === i} onClick={() => onPick(i)}><i>{LETRAS[i]}</i><span>{t}</span></button>)}
    </div>
  );
  const atras = paso > 0 && paso < 17 && <button type="button" className="link" onClick={() => setPaso(paso - 1)}>← Atrás</button>;

  let cuerpo;
  if (paso === -1) {
    cuerpo = (
      <div className="fade">
        <p className="test-paso">Test de ubicación — 5 minutos</p>
        <h1 ref={titulo} tabIndex={-1} style={{ fontSize: "clamp(32px,6vw,48px)", margin: "14px 0 16px" }}>¿En qué nivel de inglés <em style={{ color: "var(--oro-2)" }}>estás realmente?</em></h1>
        <p style={{ color: "var(--crema-2)", fontSize: 17, maxWidth: "46ch" }}>Antes de recomendarte un curso, hagamos un diagnóstico rápido. {N} preguntas de gramática, vocabulario y lectura, y dos sobre lo que buscas. Resultado inmediato.</p>
        <button className="btn xl" style={{ marginTop: 18 }} onClick={() => setPaso(0)}>Comenzar test →</button>
      </div>
    );
  } else if (paso < N) {
    const p = PREGUNTAS[paso];
    cuerpo = (
      <div className="fade" key={paso}>
        <div className="examen">
          <div className="membrete"><span>Test de ubicación · {ESCUELA.lema}</span><span>Formulario A</span></div>
          <div className="seccion">{p.s}</div>
          <p className="eyebrow">Pregunta {paso + 1}/{N}</p>
          {p.lectura && <div className="lectura"><span className="eyebrow" style={{ display: "block" }}>Lee el siguiente texto</span>{LECTURA}</div>}
          <h2 ref={titulo} tabIndex={-1}>{p.q}</h2>
          <Opciones items={p.o} sel={resp[paso]} onPick={elegir((i) => { const r = [...resp]; r[paso] = i; setResp(r); if (paso === 0) registrar("inicio"); }, paso + 1)} />
        </div>
        <div className="test-acciones">{atras}<span /></div>
      </div>
    );
  } else if (paso === N) {
    cuerpo = (
      <div className="fade"><p className="test-paso">Casi terminas</p>
        <h2 ref={titulo} tabIndex={-1} style={{ fontSize: 28, margin: "12px 0 18px" }}>¿Para qué quieres el inglés?</h2>
        <Opciones items={OBJETIVOS.map((o) => o[1])} sel={obj} onPick={elegir(setObj, N + 1)} />
        <div className="test-acciones">{atras}<span /></div></div>
    );
  } else if (paso === N + 1) {
    cuerpo = (
      <div className="fade"><p className="test-paso">Casi terminas</p>
        <h2 ref={titulo} tabIndex={-1} style={{ fontSize: 28, margin: "12px 0 18px" }}>¿Cuándo te gustaría empezar?</h2>
        <Opciones items={URGENCIAS.map((u) => u[1])} sel={urg} onPick={elegir(setUrg, N + 2)} />
        <div className="test-acciones">{atras}<span /></div></div>
    );
  } else if (paso === N + 2) {
    const listo = nombre.trim().length > 1 && acepto;
    const ver = () => {
      if (!listo) return;
      registrar("termino", { nivel: nivel.c, puntaje, objetivo: OBJETIVOS[obj][0], urgencia: URGENCIAS[urg][0], temperatura: URGENCIAS[urg][2] });
      setPaso(N + 3);
    };
    cuerpo = (
      <div className="fade"><p className="test-paso">Último paso</p>
        <h2 ref={titulo} tabIndex={-1} style={{ fontSize: 28, margin: "12px 0 8px" }}>¿Cómo te llamas?</h2>
        <p style={{ color: "var(--crema-2)" }}>Solo tu nombre, para que la escuela sepa con quién habla si decides escribirnos.</p>
        <label>Tu nombre<input type="text" autoComplete="given-name" maxLength={40} value={nombre} onChange={(e) => setNombre(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ver()} /></label>
        <AvisoMini />
        <label className="check"><input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} /><span>Leí y acepto el aviso de privacidad</span></label>
        <div className="test-acciones">{atras}<button className="btn" disabled={!listo} onClick={ver}>Ver mi resultado</button></div></div>
    );
  } else {
    const u = URGENCIAS[urg], o = OBJETIVOS[obj];
    const codigo = `[${ESCUELA.codigo}-${sesion}-${nivel.c}-${u[2]}-${origen}]`;
    const msg = `Hola, soy ${nombre.trim()}. Hice el test de nivel de ${ESCUELA.nombre}: salí nivel ${nivel.n} (${puntaje}/${N}). Lo quiero para: ${o[1].toLowerCase()}. Quiero empezar: ${u[1].toLowerCase()}. ¿Qué opciones tienen para mí? ${codigo}`;
    const ang = Math.PI * (1 - puntaje / N);
    cuerpo = (
      <div className="fade">
        <p className="test-paso">Tu resultado, {nombre.trim()}</p>
        <svg className="medidor" viewBox="0 0 240 132" role="img" aria-label={`Medidor de nivel: ${puntaje} de ${N}`}>
          <path d="M 20 120 A 100 100 0 0 1 87 27" fill="none" stroke="#c0533f" strokeWidth="16" strokeLinecap="round" />
          <path d="M 92 23 A 100 100 0 0 1 148 23" fill="none" stroke="#d3a13a" strokeWidth="16" strokeLinecap="round" />
          <path d="M 153 27 A 100 100 0 0 1 220 120" fill="none" stroke="#3f7a5c" strokeWidth="16" strokeLinecap="round" />
          <line x1="120" y1="120" x2={(120 + 84 * Math.cos(ang)).toFixed(1)} y2={(120 - 84 * Math.sin(ang)).toFixed(1)} stroke="#f7f2e7" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="120" cy="120" r="7" fill="#f7f2e7" />
        </svg>
        <h1 ref={titulo} tabIndex={-1} className="resultado-nivel">{nivel.n}</h1>
        <p className="resultado-puntos">{puntaje}/{N} correctas</p>
        <p style={{ color: "var(--crema-2)", fontSize: 16.5 }}>{nivel.txt}</p>
        <div className="curso-sugerido">
          <p className="eyebrow" style={{ margin: 0 }}>Curso recomendado · empieza en {nivel.desde}</p>
          <h3>{nivel.curso}</h3><p>{nivel.desc}</p>
        </div>
        <a className="btn xl wa" href={waLink(msg)} target="_blank" rel="noopener noreferrer" onClick={() => registrar("whatsapp", { nivel: nivel.c, puntaje, objetivo: o[0], urgencia: u[0], temperatura: u[2] })}>Enviar mi resultado por WhatsApp</a>
        <p className="hero-nota" style={{ textAlign: "center" }}>Se abre WhatsApp con tu resultado ya escrito. Tú decides si lo mandas.</p>
        <div className="test-acciones" style={{ justifyContent: "center" }}>
          <Link to="/" className="btn ghost sm" >Ver los cursos</Link>
          <button className="btn ghost sm" onClick={() => { setResp(Array(N).fill(null)); setObj(null); setUrg(null); setSesion(nuevaSesion()); setPaso(0); }}>Repetir el test</button>
        </div>
      </div>
    );
  }

  return (
    <div className="sitio">
      <Cabecera />
      <main className="test">
        {paso >= 0 && <div className="test-barra" aria-hidden="true"><i style={{ width: (paso >= N + 3 ? 100 : avance) + "%" }} /></div>}
        {cuerpo}
        <p className="hero-nota" style={{ marginTop: 32 }}>No guardamos tu nombre ni tus datos de contacto. Registramos de forma anónima tu nivel y tus respuestas para mejorar los cursos.</p>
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
      <p><b>Para qué.</b> Para contactarte sobre el curso que te recomendamos, sus horarios y la inscripción. De forma secundaria, para enviarte novedades; si no quieres recibirlas, dínoslo en el mismo chat o por correo.</p>
      <p><b>Con quién los compartimos.</b> Con nadie, salvo que una autoridad lo requiera conforme a la ley.</p>
      <p><b>Tus derechos.</b> Puedes acceder a tus datos, corregirlos, pedir que los borremos, oponerte a su uso o retirar tu consentimiento escribiendo a {CORREO}.</p>
    </details>
  );
}
