// Examen diagnóstico: lo usan /diagnostico (gratis) y la inscripción (obligatorio).
// 24 preguntas, unos 10 minutos: gramática, vocabulario y dos lecturas, de A1 a C1.
// Si cambias el número de preguntas, ajusta los cortes de NIVEL.

export const MINUTOS = 10;

const S1 = "Sección 1 — Gramática y estructuras", S2 = "Sección 2 — Vocabulario en contexto",
  S3 = "Sección 3 — Comprensión de lectura", S4 = "Sección 4 — Lectura avanzada";

const LECTURA_A = "Ana works at a small marketing company in Mexico City. Every morning, she checks her emails before the rest of the team arrives. Last month, she was asked to lead a project for a new client. She felt nervous at first, but her team was very supportive. Now, she is much more confident in her role.";
const LECTURA_B = "When their offices moved online, many managers expected people to produce much less. At first, the opposite seemed to happen: employees answered messages earlier, stayed connected later and closed more tasks. Those who looked more closely, however, noticed that the extra hours were not always useful. A large part of the day was spent in short meetings, arranged to replace conversations that used to happen by chance in a corridor.\n\nSome companies reacted by introducing “quiet mornings”, when no meetings could be scheduled. Most people said it became easier to concentrate, although a few complained that urgent questions now waited too long for an answer. According to one consultant, remote work does not succeed or fail on its own. What matters is whether a team agrees on how and when to communicate. Without that agreement, flexibility can quietly turn into an obligation to be available all day.";

const g = (q, o, a) => ({ s: S1, area: "gramatica", q, o, a });
const v = (q, o, a) => ({ s: S2, area: "vocabulario", q, o, a });
const l = (s, lectura, q, o, a) => ({ s, area: "lectura", lectura, q, o, a });

export const PREGUNTAS = [
  g("My sister ___ in Mexico City now.", ["living", "lives", "live", "is live"], 1),
  g("There ___ two books on the table.", ["is", "be", "are", "being"], 2),
  g("Yesterday I ___ to the market.", ["went", "go", "gone", "going"], 0),
  g("This bag is ___ than that one.", ["cheap", "more cheap", "cheapest", "cheaper"], 3),
  g("If it rains tomorrow, we ___ the picnic.", ["canceled", "will cancel", "are cancel", "canceling"], 1),
  g("She's been working here ___ 2019.", ["since", "for", "from", "at"], 0),
  g("The bridge ___ in 1930.", ["built", "has build", "was built", "is building"], 2),
  g("If I ___ known about the meeting, I would have attended.", ["have", "would have", "has", "had"], 3),
  g("He asked me where ___.", ["I lived", "do I live", "did I live", "live I"], 0),
  g("Not until the report was published ___ how serious the problem was.", ["we realized", "did we realize", "we had realized", "realized we"], 1),
  g("I'd rather you ___ anyone about this yet.", ["don't tell", "won't tell", "didn't tell", "not tell"], 2),

  v("Could you turn ___ the volume? It's too loud.", ["down", "off", "over", "up"], 0),
  v("She's very ___ about her new job — she can't stop talking about it.", ["bored", "tired", "excited", "worried"], 2),
  v("Can you ___ me a favor and send the file today?", ["make", "do", "give", "take"], 1),
  v("The company had to ___ the launch because the product wasn't ready.", ["put up", "put out", "put on", "put off"], 3),
  v("His explanation was so ___ that nobody could follow it.", ["concise", "candid", "convoluted", "coherent"], 2),

  l(S3, LECTURA_A, "What is Ana's job related to?", ["Teaching", "Marketing", "Engineering", "Design"], 1),
  l(S3, LECTURA_A, "What happened last month?", ["She quit her job", "She moved to a new city", "She was asked to lead a project", "She changed her email"], 2),
  l(S3, LECTURA_A, "How does Ana feel now?", ["Nervous", "Indifferent", "Confused", "More confident"], 3),

  l(S4, LECTURA_B, "What did many managers expect when their offices moved online?", ["Longer working hours", "Much lower productivity", "Fewer messages to answer", "Employees leaving the company"], 1),
  l(S4, LECTURA_B, "Why were there so many short meetings?", ["To check that people were working", "To train new employees", "To replace informal conversations", "To plan the quiet mornings"], 2),
  l(S4, LECTURA_B, "What was a disadvantage of the “quiet mornings”?", ["Urgent questions had to wait", "Nobody could concentrate", "Meetings lasted longer", "Most employees disliked them"], 0),
  l(S4, LECTURA_B, "According to the consultant, what makes the difference?", ["How many hours people work", "Whether the office is quiet", "The size of the team", "Agreeing on how and when to communicate"], 3),
  l(S4, LECTURA_B, "In the last sentence, “quietly” suggests that the change happens…", ["only during quiet mornings", "little by little, almost unnoticed", "because managers ask for silence", "after a long and open discussion"], 1),
];
export const TOTAL = PREGUNTAS.length;

// Al empezar una lectura la pantalla se queda arriba, para leer el texto antes de la pregunta
export const lecturaNueva = (i) => Boolean(PREGUNTAS[i]?.lectura) && PREGUNTAS[i - 1]?.lectura !== PREGUNTAS[i].lectura;

export const AREAS = [["gramatica", "Gramática"], ["vocabulario", "Vocabulario"], ["lectura", "Lectura"]];

export const NIVEL = [
  { max: 9, n: "Principiante", c: "PRI", banda: "A1–A2", txt: "Estás construyendo las bases. Con práctica constante en los fundamentos puedes apuntar a tu primer certificado." },
  { max: 17, n: "Intermedio", c: "INT", banda: "B1–B2", txt: "Ya tienes bases sólidas. Con preparación enfocada en el formato del examen puedes certificar tu nivel." },
  { max: TOTAL, n: "Avanzado", c: "AVA", banda: "C1 o más", txt: "Tu nivel es alto. Lo que sigue es afinar estrategia, tiempos y precisión para el examen que necesitas." },
];

export function calificar(resp) {
  const areas = Object.fromEntries(AREAS.map(([id]) => [id, [0, 0]]));
  PREGUNTAS.forEach((p, i) => { areas[p.area][1] += 1; if (resp[i] === p.a) areas[p.area][0] += 1; });
  const puntaje = Object.values(areas).reduce((s, [bien]) => s + bien, 0);
  const nivel = NIVEL.find((x) => puntaje <= x.max);
  return { puntaje, total: TOTAL, nivel: nivel.c, nivelNombre: nivel.n, banda: nivel.banda, areas };
}

// El resultado se recuerda mientras la pestaña esté abierta, para no repetir el examen al inscribirse.
const CLAVE = "ewb-examen-v2";
export function leerExamen() {
  try {
    const r = JSON.parse(sessionStorage.getItem(CLAVE));
    return r && r.total === TOTAL && NIVEL.some((x) => x.c === r.nivel) && r.areas ? r : null;
  } catch { return null; }
}
export function guardarExamen(r) {
  try { if (r) sessionStorage.setItem(CLAVE, JSON.stringify(r)); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento: solo no se recuerda */ }
}

const LETRAS = ["A", "B", "C", "D", "E"];
export function Opciones({ items, sel, onPick }) {
  return (
    <div className="opciones" role="group">
      {items.map((t, i) => <button type="button" key={t} className="opcion" aria-pressed={sel === i} onClick={() => onPick(i)}><i>{LETRAS[i]}</i><span>{t}</span></button>)}
    </div>
  );
}

export function Pregunta({ paso, elegida, onElegir, tituloRef, membrete }) {
  const p = PREGUNTAS[paso];
  return (
    <div className="examen">
      <div className="membrete"><span>{membrete}</span><span>Formulario B</span></div>
      <div className="seccion">{p.s}</div>
      <p className="eyebrow">Pregunta {paso + 1}/{TOTAL}</p>
      {p.lectura && <div className="lectura" lang="en"><span className="eyebrow" lang="es" style={{ display: "block" }}>Lee el siguiente texto</span>{p.lectura}</div>}
      <h2 ref={tituloRef} tabIndex={-1} lang="en">{p.q}</h2>
      <Opciones items={p.o} sel={elegida} onPick={onElegir} />
    </div>
  );
}

export function PorArea({ areas }) {
  return (
    <ul className="por-area" aria-label="Aciertos por sección">
      {AREAS.map(([id, t]) => <li key={id}><span>{t}</span><b>{areas[id]?.[0]}/{areas[id]?.[1]}</b></li>)}
    </ul>
  );
}
