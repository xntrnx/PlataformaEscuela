// Catálogo de certificaciones de inglés para las que se ofrece preparación.
// Es el único lugar donde se editan: portada, /certificaciones, test de nivel, contratación y
// el botón "Agregar del catálogo" de administración salen de aquí.
// Para quitar una que no se vaya a ofrecer, borra su línea (y su id en PERFILES).
//
// id      → va en la URL (?curso=toefl-ibt); no lo cambies si ya compartiste el enlace.
// nombre  → se muestra en el sitio y es el nombre del curso en la plataforma.
// corto   → (opcional) nombre abreviado para las etiquetas de la portada.
// clave   → un grupo abierto pertenece a la certificación si el nombre de su curso la contiene.

export const FAMILIAS = [
  { id: "cambridge", titulo: "Cambridge para jóvenes y adultos", texto: "Exámenes por nivel, de A2 a C2. A2 Key, B1 Preliminary y B2 First tienen además versión for Schools." },
  { id: "infantil", titulo: "Cambridge para niñas y niños", texto: "Los primeros exámenes, pensados para primaria." },
  { id: "empleo", titulo: "Cambridge para trabajo y docencia", texto: "Para empresas y para quienes enseñan inglés." },
  { id: "otras", titulo: "Otras certificaciones internacionales", texto: "Las que también piden universidades, empleadores y consulados." },
];

export const CERTIFICACIONES = [
  { id: "a2-key", familia: "cambridge", nombre: "Cambridge A2 Key", corto: "A2 Key", clave: "a2 key", organismo: "Cambridge · KET", resumen: "Inglés básico para situaciones sencillas. Con versión for Schools." },
  { id: "b1-preliminary", familia: "cambridge", nombre: "Cambridge B1 Preliminary", corto: "B1 Preliminary", clave: "b1 preliminary", organismo: "Cambridge · PET", resumen: "Inglés cotidiano para estudiar, trabajar y viajar. Con versión for Schools." },
  { id: "b2-first", familia: "cambridge", nombre: "Cambridge B2 First", corto: "B2 First", clave: "b2 first", organismo: "Cambridge · FCE", resumen: "Inglés independiente para estudiar y trabajar. Con versión for Schools." },
  { id: "c1-advanced", familia: "cambridge", nombre: "Cambridge C1 Advanced", corto: "C1 Advanced", clave: "c1 advanced", organismo: "Cambridge · CAE", resumen: "Nivel avanzado para la universidad y entornos profesionales." },
  { id: "c2-proficiency", familia: "cambridge", nombre: "Cambridge C2 Proficiency", corto: "C2 Proficiency", clave: "c2 proficiency", organismo: "Cambridge · CPE", resumen: "El nivel más alto de los exámenes de Cambridge." },

  { id: "starters", familia: "infantil", nombre: "Cambridge Pre A1 Starters", corto: "Starters", clave: "starters", organismo: "Cambridge · Young Learners", resumen: "El primer contacto con un examen de inglés." },
  { id: "movers", familia: "infantil", nombre: "Cambridge A1 Movers", corto: "Movers", clave: "movers", organismo: "Cambridge · Young Learners", resumen: "Segundo paso: frases y situaciones de todos los días." },
  { id: "flyers", familia: "infantil", nombre: "Cambridge A2 Flyers", corto: "Flyers", clave: "flyers", organismo: "Cambridge · Young Learners", resumen: "El último nivel infantil, antes de A2 Key for Schools." },

  { id: "linguaskill", familia: "empleo", nombre: "Cambridge Linguaskill", corto: "Linguaskill", clave: "linguaskill", organismo: "Cambridge", resumen: "Prueba en computadora, también en versión de negocios. Es el relevo de los antiguos exámenes Business (BEC)." },
  { id: "tkt", familia: "empleo", nombre: "Cambridge TKT", corto: "TKT", clave: "tkt", organismo: "Cambridge · Teaching Knowledge Test", resumen: "Para docentes de inglés: evalúa lo que sabes sobre enseñanza." },

  { id: "ielts", familia: "otras", nombre: "IELTS", clave: "ielts", organismo: "British Council · IDP · Cambridge", resumen: "Versiones Academic y General Training, para estudiar, trabajar o migrar." },
  { id: "toefl-ibt", familia: "otras", nombre: "TOEFL iBT", clave: "toefl ibt", organismo: "ETS", resumen: "Examen académico en computadora que piden universidades y posgrados de todo el mundo." },
  { id: "pte", familia: "otras", nombre: "PTE Academic y Core", corto: "PTE", clave: "pte", organismo: "Pearson", resumen: "Academic para universidades y visas; Core para la residencia en Canadá. Confirma cuál te piden." },
  { id: "toeic", familia: "otras", nombre: "TOEIC", clave: "toeic", organismo: "ETS", resumen: "Mide el inglés que se usa en el trabajo; lo piden muchas empresas." },
];

// Los dos caminos que se eligen en la portada. Cada caso es algo que piden en el trabajo o en la escuela.
export const PERFILES = [
  {
    id: "business", titulo: "Business", sub: "Trabajo",
    casos: [
      { titulo: "Que te contraten o te asciendan", ids: ["toeic", "linguaskill"] },
      { titulo: "Trabajar en inglés", ids: ["b1-preliminary", "b2-first", "c1-advanced"] },
      { titulo: "Trabajar o vivir en el extranjero", ids: ["ielts", "pte"] },
    ],
    particular: "Entrevistas de trabajo, presentaciones, juntas y correos en inglés.",
  },
  {
    id: "scholar", titulo: "Scholar", sub: "Estudios",
    casos: [
      { titulo: "Universidad o posgrado fuera de México", ids: ["toefl-ibt", "ielts", "pte"] },
      { titulo: "Titulación, intercambio o beca", ids: ["b1-preliminary", "b2-first", "c1-advanced", "c2-proficiency"] },
      { titulo: "Niñas, niños y adolescentes", ids: ["starters", "movers", "flyers", "a2-key"] },
      { titulo: "Docentes de inglés", ids: ["tkt"] },
    ],
    particular: "Redacción académica, exposiciones, ponencias y entrevista de admisión.",
  },
];

export const AVISO_EXAMENES = "Te preparamos para el examen; no lo aplicamos ni emitimos el certificado. El costo del examen se paga aparte a la institución que lo aplica. Los nombres de los exámenes son marcas de sus titulares y no implican afiliación ni aval. Confirma qué examen y puntaje te piden antes de inscribirte.";

export const certPorId = (id) => CERTIFICACIONES.find((c) => c.id === id) || null;
export const certsDePerfil = (perfil) => {
  const ids = new Set((PERFILES.find((p) => p.id === perfil)?.casos || []).flatMap((c) => c.ids));
  return CERTIFICACIONES.filter((c) => ids.has(c.id));
};

const plano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const esDeCert = (nombreCurso, cert) => Boolean(cert) && plano(nombreCurso).includes(plano(cert.clave));

export const rutaInscripcion = (cert) => `/contratar${cert ? `?curso=${cert.id}` : ""}`;

// Según el resultado del test de nivel (PRI, INT, AVA): a qué certificaciones apuntar
export const CERTS_POR_NIVEL = {
  PRI: ["a2-key", "b1-preliminary"],
  INT: ["b1-preliminary", "b2-first", "toeic"],
  AVA: ["c1-advanced", "c2-proficiency", "ielts", "toefl-ibt"],
};
