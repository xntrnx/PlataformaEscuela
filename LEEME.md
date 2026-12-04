# English with Beatriz · sitio y plataforma escolar

## Qué hay en el dominio

- `englishwithbeatriz.com/` → portada de la escuela: menú con Cursos, Método, **Alumnos, Profesores y Administración**, y el botón grande **Conoce tu nivel de inglés**.
- `#/diagnostico` → test de ubicación (14 preguntas del sitio original), resultado con medidor y curso recomendado, y botón de WhatsApp con el código de seguimiento. Registra de forma anónima en `eventos`.
- `#/entrar/alumnos`, `#/entrar/profesores`, `#/entrar/administracion` → inicio de sesión.
- Para medir campañas, comparte `englishwithbeatriz.com/?src=fb-enero#/diagnostico`.

Contenido de la portada (cursos, diferenciadores del método, contacto): `src/escuela.js`. Colores y tipografía: `src/styles.css`.

### Conectar el dominio
1. En el repo que hoy sirve englishwithbeatriz.com (por ejemplo `Ingl-sconBety`): Settings > Pages > Custom domain → quítalo.
2. En este repo: Settings > Pages > Source: GitHub Actions; Custom domain: `englishwithbeatriz.com`; activa *Enforce HTTPS*.
   Los registros DNS no cambian si ya apuntaban a GitHub Pages.
3. En Supabase > Authentication > URL Configuration pon `https://englishwithbeatriz.com` como Site URL.
4. Corre `supabase/schema_v4_test.sql` (el test ahora tiene 14 preguntas).

## Plataforma (alumnos · profesores · administración)

App React (Vite) + Supabase. Usa el **mismo proyecto de Supabase** que el diagnóstico de inglés.

## Qué hace cada área

**Alumnos**
- Materiales: descargar los PDF que publica su profesor, ordenados por curso y tipo.
- Una tarjeta por curso con barra de progreso (unidades completadas / unidades del curso) y la unidad en la que van.
- Tareas con estado (pendiente, vencida, entregada, calificada) y botón para subir PDF o audio (máx. 25 MB).
  Los audios grabados en Bookaroo se exportan y se suben aquí. Pueden reemplazar el archivo mientras no esté calificado.
- Calificaciones de tareas y exámenes con comentarios del profesor y promedio sobre 10.
- Sus pagos pendientes.

**Profesores**
- Materiales: subir libros, hojas de trabajo y otros PDF a cada grupo (máx. 50 MB), opcionalmente ligados a una tarea.
- Sus grupos con avance y entregas por calificar.
- Por grupo: marcar unidades terminadas, asignar tareas (audio, PDF o ambos, fecha y puntos), crear exámenes.
- Calificar entregas: escuchar el audio o abrir el PDF ahí mismo, poner calificación y comentario.
- Capturar las calificaciones de un examen para todo el grupo en una sola tabla.

**Administración**
- Prospectos: el embudo del diagnóstico (reemplaza a `panel.html`), por origen, y marcar inscritos.
- Pagos: cargos individuales o una mensualidad para todo un grupo, registrar pagos, ver vencidos; totales del mes.
- Usuarios: crear alumnos, profesores y administradores (genera contraseña temporal), cambiar rol, desactivar, reiniciar contraseña.
- Cursos: cursos con sus unidades en orden.
- Grupos: crear grupos, asignar profesor y alumnos.

## Puesta en marcha

1. **Base de datos.** En Supabase > SQL Editor corre, en este orden:
   `supabase/schema.sql`, `schema_v2.sql`, `schema_v3_aviso.sql`, `schema_v4_test.sql` `schema_v5_seguridad.sql`, `schema_v6_recursos.sql`, `schema_v7_inscripciones.sql` y `schema_v8_contratacion.sql`.
   Se puede volver a correr sin romper nada.
2. **Tu usuario admin.** Authentication > Users > Add user (con tu correo). Luego en SQL Editor:
   ```sql
   insert into public.perfiles (id, escuela, rol, nombre)
   select id, 'SB', 'admin', 'Administración' from auth.users where email = 'tu@correo.mx'
   on conflict (id) do update set rol = 'admin';
   ```
3. **Función para crear usuarios.** Con la CLI de Supabase (`brew install supabase/tap/supabase`):
   ```bash
   supabase login
   supabase link --project-ref TU_PROJECT_REF
   supabase functions deploy crear-usuario
   ```
4. **Configuración local.** Copia `.env.example` a `.env` y llena URL y clave anon.
   ```bash
   npm install
   npm run dev      # para probar en tu compu
   ```
5. **Publicar en GitHub Pages.** Sube la carpeta a un repo, en Settings > Pages elige *GitHub Actions*
   y agrega los secretos `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ESCUELA_NOMBRE`,
   `VITE_RESPONSABLE`, `VITE_DOMICILIO` y `VITE_CORREO_PRIVACIDAD`.
   Cada push a `main` publica solo (`.github/workflows/deploy.yml`).

## Seguridad (reglas en la base, no solo en la app)

- Un alumno solo ve sus grupos, sus entregas, sus calificaciones y sus pagos; no ve a otros alumnos.
- Un alumno no puede ponerse calificación ni cambiar una entrega ya calificada.
- Los archivos están en un bucket privado: solo los ven el alumno que los subió y el profesor del grupo.
  Se abren con enlaces temporales de una hora.
- Un profesor solo maneja sus grupos y no ve pagos.
- Cada administrador solo ve su escuela.

Probé estas reglas en una base local con alumnos, profesores y admins de dos escuelas.
La app compila, pero falta probarla contra tu proyecto real de Supabase.

## Aviso de privacidad para alumnos

- Corre `supabase/schema_v3_aviso.sql` en el SQL Editor (después de `schema_v2.sql`).
- Llena en el `.env` (y en los secretos del repo) `VITE_RESPONSABLE`, `VITE_DOMICILIO` y `VITE_CORREO_PRIVACIDAD`.
- La primera vez que un alumno entra, ve el aviso completo y tiene que aceptarlo para continuar.
  Si es menor de edad, lo acepta su madre, padre o tutor.
- El aviso también se puede leer sin entrar en `#/aviso` (enlace en el login y al pie de cada página).
- En Administración > Usuarios se ve qué alumnos ya lo aceptaron y cuándo.
- El texto está en `src/aviso.js`. Si lo cambias de fondo, sube `AVISO_VERSION` y a todos se les pedirá aceptarlo otra vez.
- Es un modelo basado en la LFPDPPP de 2025; conviene que lo revise un abogado antes de usarlo con alumnos reales.

## Inscripciones con pago (Stripe)

Flujo: el prospecto entra a `#/inscripcion` (desde el resultado del test o la portada), elige un grupo abierto,
paga con tarjeta u OXXO en Stripe y, al confirmarse el pago, el sistema solo:
crea su cuenta, lo mete al grupo, registra el pago, marca su código del test como inscrito y le manda un correo
para crear su contraseña. En Administración > Inscripciones aparece con el botón **Enviar acceso por WhatsApp**.
Quien paga en efectivo o transferencia se inscribe con **Inscribir manualmente** (mismo proceso).

Funciones (ya desplegadas): `inscripcion` y `stripe-webhook`, con código compartido en `supabase/functions/_shared/`.

### Para activar los cobros
1. Crea la cuenta de Stripe de la escuela (stripe.com, país México) y activa **OXXO** en Settings > Payment methods.
2. En Supabase > Edge Functions > Secrets agrega:
   - `STRIPE_SECRET_KEY` = la clave secreta (`sk_test_…` para pruebas, `sk_live_…` para cobrar de verdad)
   - `SITE_URL` = `https://englishwithbeatriz.com`
3. En Stripe > Developers > Webhooks agrega el endpoint
   `https://dotbjwmucsozsoctvzpu.supabase.co/functions/v1/stripe-webhook` con los eventos
   `checkout.session.completed`, `checkout.session.async_payment_succeeded`,
   `checkout.session.async_payment_failed`, `checkout.session.expired`.
   Copia su *Signing secret* (`whsec_…`) a Supabase como `STRIPE_WEBHOOK_SECRET`.
4. En Administración > Grupos ponle precio a cada grupo y activa "Mostrar en la página de inscripción".

Mientras no haya clave de Stripe, la página de inscripción muestra los grupos y ofrece inscribirse por WhatsApp.

### Correos de acceso
- Supabase > Authentication > URL Configuration: Site URL `https://englishwithbeatriz.com` y agrega esa URL en Redirect URLs.
- **Importante:** el servidor de correo incluido en Supabase solo sirve para pruebas (envía pocos correos por hora
  y puede limitarse a direcciones del equipo). Para alumnos reales configura un SMTP propio en
  Authentication > Emails > SMTP Settings (por ejemplo Resend, Brevo o el correo de Google Workspace de la escuela).
- Opcional: traduce las plantillas "Invite user" y "Reset password" en Authentication > Emails > Templates.

## Embudo de contratación (v8)

- `#/contratar`: el prospecto elige **curso grupal** ($1,500 MXN por módulo-mes) o **clases particulares 1 a 1**
  ($700 MXN por clase). Grupal: elige grupo → datos → contrato → pago. 1 a 1: diagnóstico de necesidades a fondo →
  paquete de clases → datos → contrato → pago.
- El contrato (`src/contratos.js`, versión `CONTRATO_VERSION`) se llena con los datos del alumno y se guarda una copia
  exacta del texto aceptado en cada solicitud. Se puede imprimir o guardar como PDF. **Modelo para revisión legal.**
- Pago con tarjeta u OXXO (Stripe, cuando esté activo) o por **transferencia**: se genera un folio y la
  administración confirma el pago en Administración > Inscripciones.
- Las tarifas viven en la tabla `tarifas` (el servidor calcula los montos ahí). Los datos bancarios para
  transferencia van en `VITE_BANCO`, `VITE_TITULAR` y `VITE_CLABE`.
- 1 a 1: al confirmarse el pago se crea un grupo privado y un plan con el diagnóstico. La administración le asigna
  profesor en Grupos; el profesor ve el diagnóstico, escribe la estrategia pedagógica y registra las clases impartidas;
  el alumno ve su estrategia y sus clases restantes.
- Si no hay SMTP propio, la cuenta se crea sin correo y desde Inscripciones se genera una contraseña temporal que se
  manda por WhatsApp.
