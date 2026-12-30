// Catálogo de certificaciones de inglés para las que se ofrece preparación.
// Es el único lugar donde se editan: portada, /certificaciones, test de nivel, contratación y
// el botón "Agregar del catálogo" de administración salen de aquí.
// Para quitar una que no se vaya a ofrecer, borra su línea.
//
// id      → va en la URL (?curso=toefl-ibt); no lo cambies si ya compartiste el enlace.
// nombre  → se muestra en el sitio y es el nombre del curso en la plataforma.
// corto   → (opcional) nombre abreviado para las etiquetas de la portada.
// clave   → un grupo abierto pertenece a la certificación si el nombre de su curso la contiene.

export const METAS = [
  { id: "extranjero", titulo: "Migrar o estudiar fuera", texto: "Visas, residencia, universidades y becas en el extranjero." },
  { id: "trabajo", titulo: "Trabajo y carrera", texto: "Contrataciones, ascensos y un certificado de tu nivel para el currículum." },
];

export const CERTIFICACIONES = [
  { id: "ielts", meta: "extranjero", nombre: "IELTS", clave: "ielts", organismo: "British Council · IDP · Cambridge", resumen: "Versiones Academic y General Training, para estudiar, trabajar o migrar." },
  { id: "toefl-ibt", meta: "extranjero", nombre: "TOEFL iBT", clave: "toefl ibt", organismo: "ETS", resumen: "Examen académico en computadora que piden universidades y posgrados de todo el mundo." },
  { id: "pte", meta: "extranjero", nombre: "PTE Academic y Core", corto: "PTE", clave: "pte", organismo: "Pearson", resumen: "Academic para universidades y visas; Core para la residencia en Canadá. Confirma cuál te piden." },

  { id: "b1-preliminary", meta: "trabajo", nombre: "Cambridge B1 Preliminary", corto: "B1 Preliminary", clave: "b1 preliminary", organismo: "Cambridge · PET", resumen: "Inglés cotidiano para estudiar, trabajar y viajar." },
  { id: "b2-first", meta: "trabajo", nombre: "Cambridge B2 First", corto: "B2 First", clave: "b2 first", organismo: "Cambridge · FCE", resumen: "Inglés independiente para estudiar y trabajar." },
  { id: "c1-advanced", meta: "trabajo", nombre: "Cambridge C1 Advanced", corto: "C1 Advanced", clave: "c1 advanced", organismo: "Cambridge · CAE", resumen: "Nivel avanzado para la universidad y entornos profesionales." },
  { id: "c2-proficiency", meta: "trabajo", nombre: "Cambridge C2 Proficiency", corto: "C2 Proficiency", clave: "c2 proficiency", organismo: "Cambridge · CPE", resumen: "El nivel más alto de los exámenes de Cambridge." },
  { id: "toeic", meta: "trabajo", nombre: "TOEIC", clave: "toeic", organismo: "ETS", resumen: "Mide el inglés que se usa en el trabajo; lo piden muchas empresas." },
];

export const AVISO_EXAMENES = "Te preparamos para el examen; no lo aplicamos ni emitimos el certificado. El costo del examen se paga aparte a la institución que lo aplica. Los nombres de los exámenes son marcas de sus titulares y no implican afiliación ni aval. Confirma qué examen y puntaje te piden antes de inscribirte.";

export const certPorId = (id) => CERTIFICACIONES.find((c) => c.id === id) || null;
export const certsDeMeta = (meta) => CERTIFICACIONES.filter((c) => c.meta === meta);

const plano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const esDeCert = (nombreCurso, cert) => Boolean(cert) && plano(nombreCurso).includes(plano(cert.clave));

export const rutaInscripcion = (cert) => `/contratar${cert ? `?curso=${cert.id}` : ""}`;

// Según el resultado del test de nivel (PRI, INT, AVA): a qué certificaciones apuntar
export const CERTS_POR_NIVEL = {
  PRI: ["b1-preliminary"],
  INT: ["b1-preliminary", "b2-first", "toeic"],
  AVA: ["c1-advanced", "c2-proficiency", "ielts", "toefl-ibt"],
};
