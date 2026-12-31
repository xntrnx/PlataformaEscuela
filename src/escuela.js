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

// Precios que se muestran mientras cargan los reales de la base (tabla tarifas)
export const TARIFAS_POR_DEFECTO = { modulo: 1500 };  // las clases 1 a 1 son a convenir

// Datos para pago por transferencia (se muestran al reservar). Llénalos en el .env o en los secretos del repo.
export const TRANSFERENCIA = {
  banco: env.VITE_BANCO || "",
  titular: env.VITE_TITULAR || "",
  clabe: env.VITE_CLABE || "",
};

// Lo que distingue a la escuela. Se basa en lo que de verdad ofrece: preparación por certificación o 1 a 1,
// práctica evaluada y seguimiento visible en la plataforma.
export const DIFERENCIADORES = [
  { tag: "01 · Con un objetivo", titulo: "Te preparas para tu examen", texto: "No compras un nivel genérico: eliges la certificación que te piden y las clases se enfocan en sus habilidades y su formato." },
  { tag: "02 · Hablar, no solo entender", titulo: "Tu voz también se evalúa", texto: "Muchas tareas se entregan en audio. Tu docente escucha cómo hablas y te devuelve una calificación con comentarios concretos." },
  { tag: "03 · Practicar con medida", titulo: "Exámenes y entregas con fecha", texto: "Practicas con exámenes de opción múltiple y entregas con fecha límite. Sabes qué sigue y cuándo." },
  { tag: "04 · Avance visible", titulo: "Sabes exactamente dónde vas", texto: "En la plataforma ves lo que has entregado, tus calificaciones y tus próximas clases en línea." },
];
