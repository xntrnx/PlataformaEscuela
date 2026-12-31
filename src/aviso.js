// Aviso de privacidad integral para alumnos inscritos.
// Los datos del responsable vienen del .env. Si cambias el texto de forma importante,
// sube AVISO_VERSION: a cada alumno se le pedirá aceptarlo de nuevo al entrar.
import { ESCUELA_NOMBRE } from "./supabase";
import { ESCUELA } from "./escuela";

export const AVISO_VERSION = "2026-12-c";
export const AVISO_FECHA = "31 de diciembre de 2026";

const env = import.meta.env;
export const RESPONSABLE = env.VITE_RESPONSABLE || "englishwithbeatriz";
export const DOMICILIO = env.VITE_DOMICILIO || "Calle Sur 24 número 27, San Agustín, Ecatepec, Estado de México";
export const CORREO = env.VITE_CORREO_PRIVACIDAD || "";   // sin correo propio no se muestra ninguno
export const TELEFONO = ESCUELA.whatsapp.replace(/^(52)(\d{2})(\d{4})(\d{4})$/, "+$1 $2 $3 $4");
// Por dónde escribirle a la escuela: su correo si está configurado; si no, WhatsApp
export const CONTACTO = CORREO ? `al correo ${CORREO}` : `por WhatsApp al ${TELEFONO}`;

// Cada sección: [título, párrafos o listas]. Un arreglo dentro de los párrafos se muestra como lista.
export const SECCIONES = [
  ["Quién es responsable de tus datos", [
    `${RESPONSABLE} (en adelante, "${ESCUELA_NOMBRE}"), con domicilio en ${DOMICILIO}, es responsable del tratamiento de los datos personales que nos proporcionas como alumno inscrito, conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.`,
  ]],
  ["Qué datos personales tratamos", [
    "Para darte el servicio usamos estos datos:",
    [
      "Identificación y contacto: nombre completo, correo electrónico y, si nos lo das, número de teléfono o WhatsApp.",
      "De ingreso: el resultado de tu examen diagnóstico y, en clases 1 a 1, lo que nos cuentas sobre tus objetivos, experiencia, dificultades y disponibilidad.",
      "Académicos: grupos y cursos en los que estás inscrito, avance por unidades, tareas entregadas, calificaciones de tareas y exámenes y comentarios de tus profesores.",
      "Evidencias de trabajo: los archivos PDF y las grabaciones de audio que subes como tareas. Las grabaciones contienen tu voz; las usamos solo para evaluar tu desempeño, nunca para identificarte por medios biométricos.",
      "Administrativos y de pago: cargos, montos, fechas de pago y método de pago. No guardamos números de tarjeta ni de cuentas bancarias.",
      "De uso de la plataforma: tu usuario, fecha de alta y la fecha en que aceptaste este aviso.",
    ],
    "No te pedimos datos personales sensibles.",
  ]],
  ["Para qué los usamos", [
    "Finalidades necesarias para el servicio (no requieren tu consentimiento por separado, porque sin ellas no podemos darte clases):",
    [
      "Darte acceso a la plataforma e inscribirte en tus grupos y cursos.",
      "Ubicar tu nivel y diseñar tu estrategia de aprendizaje.",
      "Asignarte tareas y exámenes, recibir tus evidencias, evaluarlas y mostrarte tu progreso y calificaciones.",
      "Llevar el control de tus pagos, emitir recordatorios y, si lo pides, comprobantes o facturas.",
      "Comunicarnos contigo sobre horarios, cambios de grupo, avisos del curso y temas administrativos.",
      "Cumplir obligaciones legales y fiscales.",
    ],
    "Finalidades adicionales (puedes negarte sin que eso afecte tus clases):",
    [
      "Enviarte información sobre otros cursos, promociones y eventos.",
      "Usar tus resultados, sin tu nombre ni datos que te identifiquen, para mejorar los programas de estudio.",
    ],
    `Si no quieres que usemos tus datos para estas finalidades adicionales, escríbenos ${CONTACTO} en cualquier momento.`,
  ]],
  ["Con quién compartimos tus datos", [
    "No vendemos ni rentamos tus datos. Tus profesores ven solo la información de los grupos en los que te dan clase, y el personal administrativo la necesaria para inscripciones y pagos.",
    "Usamos proveedores que guardan la información por nosotros y solo pueden usarla para darnos su servicio: Supabase, Inc. (base de datos, almacenamiento de archivos y acceso a la plataforma), cuyos servidores pueden estar fuera de México. Esto es una remisión a un encargado, no una transferencia.",
    "Solo compartiríamos tus datos con terceros cuando una ley o una autoridad competente lo exija.",
  ]],
  ["Alumnos menores de edad", [
    "Si el alumno es menor de 18 años, su madre, padre o tutor es quien acepta este aviso y puede ejercer los derechos que aquí se describen en su nombre.",
  ]],
  ["Cómo cuidamos tus datos", [
    "La plataforma aplica reglas de acceso por usuario: cada alumno ve solo su propia información, y los archivos se guardan en un almacenamiento privado que se abre con enlaces temporales. Aun así, ningún sistema es infalible; si detectamos una vulneración que te afecte, te lo informaremos.",
  ]],
  ["Tus derechos y cómo ejercerlos", [
    "Puedes acceder a tus datos, pedir que los corrijamos, que los cancelemos u oponerte a su uso (derechos ARCO), así como revocar tu consentimiento o limitar el uso de tus datos.",
    `Envía tu solicitud ${CONTACTO} indicando tu nombre, un medio para responderte, lo que pides y, si es corrección, el dato correcto. Necesitamos verificar tu identidad (o la de tu representante) antes de atenderla. Te responderemos en un plazo máximo de 20 días hábiles y, si procede, lo haremos efectivo dentro de los 15 días hábiles siguientes.`,
    "Ten en cuenta que, si cancelas datos necesarios para el servicio, ya no podremos darte acceso a la plataforma. Algunas constancias, como las de pagos, debemos conservarlas el tiempo que marca la ley.",
  ]],
  ["Cuánto tiempo guardamos tus datos", [
    "Mientras estés inscrito y hasta por dos años después de tu último curso, para poder darte constancias o reinscribirte. Los datos de pagos se conservan el tiempo que exigen las leyes fiscales. Después se eliminan o se vuelven anónimos.",
  ]],
  ["Cookies y almacenamiento del navegador", [
    "La plataforma guarda en tu navegador solo lo necesario para mantener tu sesión abierta y recordar la pestaña en la que estabas. No usamos cookies de publicidad ni de rastreo.",
  ]],
  ["Cambios a este aviso", [
    "Si cambiamos este aviso, te lo mostraremos en la plataforma la próxima vez que entres y te pediremos aceptarlo de nuevo. La versión vigente siempre estará disponible en el enlace \"Aviso de privacidad\".",
    "Si consideras que tu derecho a la protección de datos fue vulnerado, puedes acudir a la autoridad competente en la materia, la Secretaría Anticorrupción y Buen Gobierno.",
  ]],
];
