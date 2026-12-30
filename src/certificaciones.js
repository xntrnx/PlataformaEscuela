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
  { id: "extranjero", titulo: "Estudiar o migrar", texto: "Universidades, posgrados, becas y trámites fuera de México." },
  { id: "titulacion", titulo: "Titularte en México", texto: "Requisitos de egreso, posgrado, convocatorias y constancia SEP." },
  { id: "trabajo", titulo: "Trabajo", texto: "Contrataciones, ascensos y requisitos de tu empresa." },
  { id: "nivel", titulo: "Certificar tu nivel", texto: "Diplomas por nivel del Marco Común Europeo (A2 a C2)." },
];

export const CERTIFICACIONES = [
  { id: "toefl-ibt", meta: "extranjero", nombre: "TOEFL iBT", clave: "toefl ibt", organismo: "ETS", resumen: "Examen académico en computadora que piden universidades y posgrados de todo el mundo." },
  { id: "ielts", meta: "extranjero", nombre: "IELTS", clave: "ielts", organismo: "British Council · IDP · Cambridge", resumen: "Versiones Academic y General Training, para estudiar, trabajar o migrar." },
  { id: "pte", meta: "extranjero", nombre: "PTE Academic", clave: "pte", organismo: "Pearson", resumen: "Examen académico en computadora para admisiones y algunos trámites migratorios." },
  { id: "duolingo", meta: "extranjero", nombre: "Duolingo English Test", corto: "Duolingo", clave: "duolingo", organismo: "Duolingo", resumen: "Examen en línea que presentas desde casa y aceptan muchas universidades." },

  { id: "toefl-itp", meta: "titulacion", nombre: "TOEFL ITP", clave: "toefl itp", organismo: "ETS", resumen: "El que piden muchas universidades mexicanas para egreso, posgrado y becas." },
  { id: "cenni", meta: "titulacion", nombre: "CENNI", clave: "cenni", organismo: "SEP", resumen: "Constancia oficial de tu nivel de idioma. Te preparamos para el examen con el que la tramitas." },
  { id: "exaver", meta: "titulacion", nombre: "EXAVER", clave: "exaver", organismo: "Universidad Veracruzana", resumen: "Exámenes de acreditación de inglés de la UV, por nivel." },
  { id: "itep", meta: "titulacion", nombre: "iTEP", clave: "itep", organismo: "iTEP", resumen: "Examen en computadora que aceptan algunas instituciones y empresas." },

  { id: "toeic", meta: "trabajo", nombre: "TOEIC", clave: "toeic", organismo: "ETS", resumen: "Mide el inglés que se usa en el trabajo; lo piden muchas empresas." },
  { id: "linguaskill", meta: "trabajo", nombre: "Linguaskill", clave: "linguaskill", organismo: "Cambridge", resumen: "Examen en línea y adaptable que usan empresas y universidades." },
  { id: "aptis", meta: "trabajo", nombre: "Aptis ESOL", clave: "aptis", organismo: "British Council", resumen: "Evaluación flexible por habilidades para instituciones y empresas." },

  { id: "a2-key", meta: "nivel", nombre: "Cambridge A2 Key", corto: "A2 Key", clave: "a2 key", organismo: "Cambridge · KET", resumen: "Primer certificado: comunicación en situaciones sencillas." },
  { id: "b1-preliminary", meta: "nivel", nombre: "Cambridge B1 Preliminary", corto: "B1 Preliminary", clave: "b1 preliminary", organismo: "Cambridge · PET", resumen: "Inglés cotidiano para estudiar, trabajar y viajar." },
  { id: "b2-first", meta: "nivel", nombre: "Cambridge B2 First", corto: "B2 First", clave: "b2 first", organismo: "Cambridge · FCE", resumen: "Inglés independiente para estudiar y trabajar." },
  { id: "c1-advanced", meta: "nivel", nombre: "Cambridge C1 Advanced", corto: "C1 Advanced", clave: "c1 advanced", organismo: "Cambridge · CAE", resumen: "Nivel avanzado para la universidad y entornos profesionales." },
  { id: "c2-proficiency", meta: "nivel", nombre: "Cambridge C2 Proficiency", corto: "C2 Proficiency", clave: "c2 proficiency", organismo: "Cambridge · CPE", resumen: "El nivel más alto de los exámenes de Cambridge." },
  { id: "michigan", meta: "nivel", nombre: "Michigan (MET · ECCE · ECPE)", corto: "Michigan", clave: "michigan", organismo: "Michigan Language Assessment", resumen: "Certificaciones de Michigan de nivel intermedio a avanzado." },
  { id: "trinity", meta: "nivel", nombre: "Trinity ISE", clave: "trinity", organismo: "Trinity College London", resumen: "Integrated Skills in English: evalúa las habilidades de forma integrada." },
  { id: "oxford", meta: "nivel", nombre: "Oxford Test of English", corto: "Oxford Test", clave: "oxford test", organismo: "Oxford University Press", resumen: "Examen en línea que se presenta por módulos de habilidad." },
  { id: "languagecert", meta: "nivel", nombre: "LanguageCert", clave: "languagecert", organismo: "LanguageCert", resumen: "Certificaciones internacionales por nivel, en centro o en línea." },
];

export const AVISO_EXAMENES = "Te preparamos para el examen; no lo aplicamos ni emitimos el certificado. El costo del examen se paga aparte a la institución que lo aplica. Los nombres de los exámenes son marcas de sus titulares y no implican afiliación ni aval. Confirma qué examen y puntaje te piden antes de inscribirte.";

export const certPorId = (id) => CERTIFICACIONES.find((c) => c.id === id) || null;
export const certsDeMeta = (meta) => CERTIFICACIONES.filter((c) => c.meta === meta);

const plano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const esDeCert = (nombreCurso, cert) => Boolean(cert) && plano(nombreCurso).includes(plano(cert.clave));

export const rutaInscripcion = (cert) => `/contratar${cert ? `?curso=${cert.id}` : ""}`;

// Según el resultado del test de nivel (PRI, INT, AVA): a qué certificaciones apuntar
export const CERTS_POR_NIVEL = {
  PRI: ["a2-key", "b1-preliminary"],
  INT: ["b1-preliminary", "toefl-itp", "toeic", "linguaskill"],
  AVA: ["b2-first", "c1-advanced", "toefl-ibt", "ielts"],
};
