import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase, q } from "../../supabase";
import { useLoad, Cargando, Fallo, Vacio, Accion, Badge, fechaHora } from "../../ui";
import { falta, useAhora } from "../../tiempo";

const LETRAS = "ABCDEF";
const porOrden = (a, b) => a.orden - b.orden;

async function cargar(id) {
  const ex = await q(supabase.from("examenes")
    .select(`id, titulo, fecha, puntos, automatico, publicado, cierra, mostrar_respuestas, grupo:grupos(nombre),
             examen_preguntas(id, orden, enunciado, puntos, examen_opciones(id, orden, texto)),
             examen_intentos(id)`)
    .eq("id", id).maybeSingle());
  // El resultado lo arma el servidor (y solo revela las respuestas correctas si el profesor lo permite)
  const resultado = ex?.examen_intentos?.length ? await q(supabase.rpc("revisar_examen", { p_examen: id })) : null;
  return { ex, resultado };
}

export default function PresentarExamen() {
  const { id } = useParams();
  const ahora = useAhora(30000);
  const { data, error, loading, reload } = useLoad(() => cargar(id), [id]);
  const [resp, setResp] = useState({});
  const [fin, setFin] = useState(null); // resultado recién obtenido al entregar

  if (loading && !data) return <Cargando />;
  if (error) return <Fallo msg={error} />;
  const { ex } = data;
  const resultado = fin || data.resultado;
  const volver = <p className="migas"><Link to="/alumno">← Mis cursos</Link></p>;

  if (!ex || !ex.automatico || (!ex.publicado && !resultado) || !ex.examen_preguntas.length && !resultado) {
    return <>{volver}<section className="card"><Vacio>Este examen no está disponible. Si crees que es un error, avisa a tu profesor.</Vacio></section></>;
  }
  if (resultado) return <>{volver}<Resultado ex={ex} r={resultado} /></>;

  const preguntas = [...ex.examen_preguntas].sort(porOrden);
  const cerrado = ex.cierra && new Date(ex.cierra) < ahora;
  if (cerrado) {
    return <>{volver}<h1>{ex.titulo}</h1><section className="card"><Vacio>El plazo para presentar este examen cerró ({fechaHora(ex.cierra)}). Habla con tu profesor si necesitas otra oportunidad.</Vacio></section></>;
  }

  const contestadas = preguntas.filter((p) => resp[p.id]).length;
  const entregar = async () => {
    const faltan = preguntas.length - contestadas;
    const aviso = faltan
      ? `Te faltan ${faltan} ${faltan === 1 ? "pregunta" : "preguntas"} por contestar y contarán como incorrectas. Solo puedes presentar el examen una vez. ¿Entregar de todos modos?`
      : "Solo puedes presentar el examen una vez. ¿Entregar tus respuestas?";
    if (!window.confirm(aviso)) return;
    const r = await q(supabase.rpc("entregar_examen", { p_examen: ex.id, p_respuestas: resp }));
    setFin(r);
    window.scrollTo({ top: 0 });
    reload();
  };

  return (
    <>
      {volver}
      <h1>{ex.titulo}</h1>
      <p className="soft">{ex.grupo?.nombre} · {preguntas.length} preguntas · vale {ex.puntos} puntos</p>
      <section className="card aviso-examen">
        <p style={{ margin: 0 }}>Elige <b>una respuesta</b> en cada pregunta. Solo puedes presentar este examen <b>una vez</b>.
          {ex.cierra && <> Cierra {fechaHora(ex.cierra)} (<b>{falta(ex.cierra, ahora)}</b>).</>}</p>
      </section>

      <form onSubmit={(e) => e.preventDefault()}>
        {preguntas.map((p, i) => (
          <fieldset key={p.id} className="card pregunta-examen">
            <legend><span className="num">{i + 1}</span> {p.enunciado}</legend>
            <div className="opciones-examen">
              {[...p.examen_opciones].sort(porOrden).map((o, k) => (
                <label key={o.id} className={"op-examen" + (resp[p.id] === o.id ? " si" : "")}>
                  <input type="radio" name={"p" + p.id} checked={resp[p.id] === o.id} onChange={() => setResp({ ...resp, [p.id]: o.id })} />
                  <i aria-hidden="true">{LETRAS[k]}</i><span>{o.texto}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="barra-entrega">
          <span className="soft sm">Contestadas: <b>{contestadas}</b> de {preguntas.length}</span>
          <Accion className="btn" onClick={entregar}>Entregar examen</Accion>
        </div>
      </form>
    </>
  );
}

function Resultado({ ex, r }) {
  const puntaje = Number(r.puntaje), max = Number(r.puntos);
  const buena = max ? puntaje / max >= 0.6 : false;
  const preguntas = [...ex.examen_preguntas].sort(porOrden);
  const rev = r.revision ? Object.fromEntries(r.revision.map((x) => [x.pregunta_id, x])) : null;
  return (
    <>
      <h1>{ex.titulo}</h1>
      <section className="card resultado-examen">
        <p className="eyebrow">Tu resultado</p>
        <p className="nota"><b>{puntaje}</b> <span>de {max}</span></p>
        <p>{r.aciertos} de {r.total} respuestas correctas · <Badge tono={buena ? "verde" : "ambar"}>{buena ? "Aprobado" : "Sigue practicando"}</Badge></p>
        <p className="soft sm">Entregado ({fechaHora(r.enviado)}). Esta calificación ya quedó guardada con tus notas del curso.</p>
      </section>
      {rev ? (
        <section className="card">
          <h2>Revisión</h2>
          {preguntas.map((p, i) => {
            const x = rev[p.id];
            return (
              <div key={p.id} className={"revision " + (x?.acierto ? "bien" : "mal")}>
                <p><b>{i + 1}. {p.enunciado}</b> {x?.acierto ? <Badge tono="verde">Correcta</Badge> : <Badge tono="rojo">{x?.elegida ? "Incorrecta" : "Sin responder"}</Badge>}</p>
                <ul className="opciones-lista">{[...p.examen_opciones].sort(porOrden).map((o, k) => (
                  <li key={o.id} className={(o.id === x?.correcta_id ? "correcta " : "") + (o.id === x?.elegida && !x?.acierto ? "elegida-mal" : "")}>
                    <i>{LETRAS[k]}</i><span>{o.texto}</span>
                    {o.id === x?.elegida && <span className="soft sm"> · tu respuesta</span>}
                    {o.id === x?.correcta_id && <Badge tono="verde">Respuesta correcta</Badge>}
                  </li>
                ))}</ul>
              </div>
            );
          })}
        </section>
      ) : <p className="soft sm">Tu profesor decidió no mostrar las respuestas correctas de este examen.</p>}
    </>
  );
}
