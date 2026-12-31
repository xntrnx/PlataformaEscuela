// Contrato de prestación de servicios educativos de lengua extranjera (inglés).
// Modelo para revisión legal. Si cambias el texto de fondo, sube CONTRATO_VERSION:
// cada solicitud guarda la versión y una copia exacta del texto que aceptó el alumno.
import { ESCUELA } from "./escuela";
import { RESPONSABLE, DOMICILIO, CORREO, TELEFONO, CONTACTO } from "./aviso";

export const CONTRATO_VERSION = "2026-12-d";
export const DURACION_CLASE_MIN = 60;      // minutos por clase particular
export const VIGENCIA_PARTICULAR_DIAS = 90; // días para tomar las clases particulares pagadas

const $ = (n) => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
const fechaLarga = (d) => (d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "por confirmar");
const MODALIDAD = { presencial: "presencial", en_linea: "en línea", mixta: "mixta (presencial y en línea)" };

/**
 * d = { tipo: "grupal" | "particular", nombre, email, telefono, tutor,
 *       grupo: { curso, nombre, horario, modalidad, inicio }, precioUnitario, total, fecha }
 * En clases 1 a 1 no hay precio ni número de clases: se acuerdan después del registro.
 * Devuelve [titulo, [párrafos]] por cláusula.
 */
export function contrato(d) {
  const grupal = d.tipo === "grupal";
  const contratante = d.tutor
    ? `${d.tutor}, en su carácter de madre, padre o tutor de ${d.nombre} (en adelante, "el Alumno")`
    : `${d.nombre} (en adelante, "el Alumno")`;
  const servicio = grupal
    ? [
        `Curso grupal de preparación de inglés: ${d.grupo?.curso ?? ""} · ${d.grupo?.nombre ?? ""}.`,
        `Duración: un (1) mes de clases (cuatro semanas), con inicio el ${fechaLarga(d.grupo?.inicio)}.`,
        `Horario: ${d.grupo?.horario || "el publicado para el grupo"}. Modalidad: ${MODALIDAD[d.grupo?.modalidad] || "la publicada para el grupo"}.`,
        "Incluye: las clases del mes, materiales de estudio en formato digital (PDF) en la plataforma, tareas con retroalimentación (incluidas tareas orales en audio), ejercicios de práctica de examen y seguimiento de avance en la plataforma.",
      ]
    : [
        `Clases particulares de inglés, modalidad uno a uno, con un profesor asignado por el Prestador, en sesiones de ${DURACION_CLASE_MIN} minutos. El número de clases se acuerda junto con el precio (cláusula cuarta).`,
        "Incluye: análisis del diagnóstico de necesidades que el Alumno contestó al contratar, diseño de una estrategia pedagógica personalizada con base en sus objetivos, materiales digitales en la plataforma y seguimiento de avance.",
        `Las clases se agendan de común acuerdo y deben tomarse dentro de los ${VIGENCIA_PARTICULAR_DIAS} días naturales siguientes a la fecha de cada pago.`,
      ];
  const precio = grupal
    ? `${$(d.precioUnitario)} por mes. Total a pagar por este contrato: ${$(d.total)}.`
    : "El precio y el número de clases se determinan según los objetivos y necesidades del Alumno. El Prestador lo contactará para acordarlos y le informará el total por escrito (correo o WhatsApp) antes de cualquier pago. El registro en la plataforma no genera cobro ni obliga a contratar: la obligación de pago surge solo cuando el Alumno acepta por escrito el precio informado.";

  return [
    ["Partes", [
      `CONTRATO DE PRESTACIÓN DE SERVICIOS EDUCATIVOS DE LENGUA EXTRANJERA (INGLÉS) que celebran, por una parte, ${RESPONSABLE}, que opera bajo el nombre comercial "${ESCUELA.nombre}", con domicilio en ${DOMICILIO} y ${CORREO ? `correo ${CORREO}` : `WhatsApp ${TELEFONO}`} (en adelante, "el Prestador"), y por la otra ${contratante}, con correo ${d.email}${d.telefono ? ` y teléfono ${d.telefono}` : ""}, al tenor de las siguientes cláusulas.`,
    ]],
    ["Primera. Objeto", [
      "El Prestador se obliga a impartir al Alumno servicios educativos de enseñanza del idioma inglés como lengua extranjera, en los términos descritos en las cláusulas segunda y tercera, y el Alumno (o quien contrata en su nombre) se obliga a pagar el precio convenido.",
      "Los servicios son de educación no formal: no forman parte del sistema educativo nacional ni otorgan por sí mismos validez oficial de estudios.",
    ]],
    ["Segunda. Servicio contratado", servicio],
    ["Tercera. Exámenes de certificación", [
      "Los servicios consisten en clases de preparación. No incluyen el examen de certificación, su inscripción ni su costo, que el Alumno contrata y paga directamente a la institución que lo aplica, sujeto a las reglas, fechas y requisitos de esta.",
      "El Prestador no aplica exámenes ni expide certificados oficiales, y no garantiza un puntaje, nivel o resultado determinado, que depende también del desempeño del Alumno. Los nombres de los exámenes son marcas de sus respectivos titulares y su mención no implica afiliación, patrocinio ni aval.",
    ]],
    ["Cuarta. Precio y forma de pago", [
      precio,
      "El precio es en moneda nacional e incluye los impuestos aplicables. El pago se realiza por adelantado mediante tarjeta, pago en tienda OXXO o transferencia bancaria. El lugar o las clases se confirman cuando el pago queda acreditado.",
      grupal
        ? "Los meses siguientes del curso se contratan y pagan por separado antes de su inicio, con el precio vigente en ese momento. El Prestador avisará cualquier cambio de precio con al menos 30 días naturales de anticipación."
        : "Las clases adicionales se acuerdan y pagan por separado.",
    ]],
    ["Quinta. Obligaciones del Prestador", [
      "Impartir los servicios con personal capacitado en la enseñanza del inglés; proporcionar los materiales digitales y el acceso a la plataforma; informar al Alumno sobre su avance y calificaciones; respetar los horarios convenidos y reponer, sin costo, cualquier clase que el propio Prestador cancele.",
    ]],
    ["Sexta. Obligaciones del Alumno", [
      "Pagar el precio en tiempo; asistir puntualmente; realizar las actividades del curso; tratar con respeto a profesores y compañeros, y usar los materiales y el acceso a la plataforma solo para su aprendizaje personal, sin compartirlos ni reproducirlos.",
      grupal
        ? "Las clases a las que el Alumno no asista no se reponen ni se reembolsan, aunque los materiales y tareas del mes seguirán disponibles en la plataforma."
        : "Para reprogramar una clase particular, el Alumno debe avisar con al menos 24 horas de anticipación. Si no asiste sin aviso, la clase se considera impartida.",
    ]],
    ["Séptima. Cancelación y reembolsos", [
      `El Alumno puede revocar este contrato sin responsabilidad dentro de los cinco (5) días hábiles siguientes a ${grupal ? "su aceptación" : "que acepte el precio"}, siempre que el servicio no haya comenzado, y se le reembolsará íntegramente lo pagado.`,
      grupal
        ? "Una vez iniciado el mes contratado no procede reembolso de ese mes, salvo que el Prestador no imparta el servicio o lo modifique de forma sustancial (por ejemplo, cambio de horario o modalidad no aceptado por el Alumno), en cuyo caso se reembolsará la parte no impartida. Si el grupo no se abre por falta de cupo mínimo, se reembolsará el total."
        : "Las clases pagadas y no impartidas por causa del Prestador se reembolsan. Las clases que el Alumno no programe dentro de la vigencia pactada vencen sin reembolso.",
      "Los reembolsos se realizan por el mismo medio de pago o por transferencia, dentro de los 15 días hábiles siguientes a la solicitud.",
    ]],
    ["Octava. Datos personales", [
      "El Prestador trata los datos personales del Alumno conforme a su aviso de privacidad para alumnos, disponible en la plataforma, que el Alumno declara conocer y aceptar.",
    ]],
    ["Novena. Contratación por medios electrónicos", [
      "Las partes reconocen que este contrato se celebra y acepta por medios electrónicos, y que la constancia de aceptación (fecha, hora y versión del contrato) que conserva el Prestador tiene plena validez. El Alumno puede descargar o imprimir una copia antes y después de aceptarlo.",
      d.tutor ? "Quien contrata declara ser madre, padre o tutor del Alumno menor de edad y contar con facultades para obligarse en su nombre." : "El Alumno declara ser mayor de edad y tener capacidad legal para contratar.",
    ]],
    ["Décima. Quejas y jurisdicción", [
      `Cualquier duda o queja puede presentarse ${CONTACTO}, y el Prestador responderá en un plazo máximo de 5 días hábiles. En la vía administrativa, la Procuraduría Federal del Consumidor (PROFECO) es competente para conocer de cualquier controversia. Para la interpretación y cumplimiento de este contrato, las partes se someten a las leyes federales de los Estados Unidos Mexicanos y a los tribunales competentes del domicilio del Prestador.`,
    ]],
    ["Aceptación", [
      `Contrato aceptado electrónicamente el ${fechaLarga(d.fecha)} · Versión ${CONTRATO_VERSION}.`,
    ]],
  ];
}

export const contratoATexto = (secciones) => secciones.map(([t, ps]) => `${t.toUpperCase()}\n${ps.join("\n")}`).join("\n\n");
