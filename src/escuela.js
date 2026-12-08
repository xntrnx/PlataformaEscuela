// Contenido y datos de contacto de la escuela. Para otra escuela, cambia este archivo y el .env.
import { ESCUELA_NOMBRE } from "./supabase";

const env = import.meta.env;
export const ESCUELA = {
  nombre: ESCUELA_NOMBRE,
  codigo: env.VITE_ESCUELA_CODIGO || "EWB",       // mismo código que en perfiles.escuela
  whatsapp: env.VITE_WHATSAPP || "525512623230",    // con lada de país, sin + ni espacios
  correo: env.VITE_CORREO_CONTACTO || "",
  instagram: env.VITE_INSTAGRAM || "",               // URL completa, opcional
  lema: "Inglés a tu medida",
};

export const waLink = (texto) => `https://wa.me/${ESCUELA.whatsapp}?text=${encodeURIComponent(texto)}`;

// `curso` es el nombre con el que empiezan los cursos en la base (lleva a sus grupos en la inscripción);
// `resumen` es la frase corta de la portada y `objetivo` el texto completo de la página de cursos.
export const NIVELES = [
  { nombre: "Básico", curso: "Básico", resumen: "Desenvuélvete en tu vida diaria.", objetivo: "Comunicarte en situaciones cotidianas: presentarte, dar información personal, hacer preguntas simples y desenvolverte en interacciones básicas de la vida diaria." },
  { nombre: "Intermedio", curso: "Intermedio", resumen: "Conversa con fluidez sobre tu día a día.", objetivo: "Mantener conversaciones más fluidas sobre temas cotidianos y familiares, narrar experiencias pasadas, expresar opiniones y resolver situaciones inesperadas." },
  { nombre: "Avanzado", curso: "Avanzado", resumen: "Comunícate con soltura en lo académico y profesional.", objetivo: "Comunicarte con fluidez en contextos académicos y profesionales, argumentar puntos de vista complejos y comprender conversaciones y textos especializados." },
  { nombre: "Proficiency", curso: "Proficiency", resumen: "Dominio casi nativo, con todos los matices.", objetivo: "Alcanzar un dominio casi nativo del idioma: matices de registro formal e informal, negociación, presentaciones de alto nivel y comprensión de contenido especializado." },
];

// Enlace al proceso de inscripción: sin argumento abre la elección de servicio; con un nivel, directo a sus grupos.
export const rutaInscripcion = (nivel) => (nivel ? `/contratar?curso=${encodeURIComponent(nivel.curso)}` : "/contratar");

export const ESPECIALES = [
  { tag: "Clases particulares 1 a 1 · $700 por clase", titulo: "Un plan diseñado solo para ti", texto: "Antes de empezar contestas un diagnóstico a fondo de tus objetivos y necesidades. Con eso, un profesor altamente capacitado diseña tu estrategia pedagógica y trabaja contigo uno a uno." },
  { tag: "Business English", titulo: "Inglés para el entorno profesional", texto: "Correos, juntas, negociaciones y presentaciones en inglés. Puedes tomarlo como clases particulares enfocadas en tu industria y tus situaciones reales." },
];

// Precios que se muestran mientras cargan los reales de la base (tabla tarifas)
export const TARIFAS_POR_DEFECTO = { modulo: 1500, clase_particular: 700 };

// Datos para pago por transferencia (se muestran al reservar). Llénalos en el .env o en los secretos del repo.
export const TRANSFERENCIA = {
  banco: env.VITE_BANCO || "",
  titular: env.VITE_TITULAR || "",
  clabe: env.VITE_CLABE || "",
};

// Lo que distingue a la escuela. Se basa en lo que de verdad ofrece: diagnóstico antes de inscribirte,
// módulos mensuales, práctica oral evaluada y seguimiento visible en la plataforma.
export const DIFERENCIADORES = [
  { tag: "01 · Diagnóstico primero", titulo: "Empiezas en tu nivel real", texto: "Antes de inscribirte haces un test de ubicación. El curso que te recomendamos sale de tu puntaje, no de lo que haya disponible." },
  { tag: "02 · Hablar, no solo entender", titulo: "Tu voz también se evalúa", texto: "Muchas tareas se entregan en audio. Tu docente escucha cómo hablas y te devuelve una calificación con comentarios concretos." },
  { tag: "03 · Avance visible", titulo: "Sabes exactamente dónde vas", texto: "En la plataforma ves qué unidades llevas, tus calificaciones y lo que falta. Nada de terminar el mes sin saber si avanzaste." },
  { tag: "04 · Compromiso mes a mes", titulo: "Módulos de un mes", texto: "Cada nivel se divide en 4 módulos mensuales. Avanzas paso a paso, con metas cortas y claras, sin amarrarte a un año completo." },
];
