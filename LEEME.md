# English with Beatriz · sitio y plataforma escolar

## Qué hay en el dominio

- `englishwithbeatriz.com/` → portada: qué ofrece la escuela y dos botones grandes, *Business* (trabajo) y *Scholar* (estudios), que despliegan las certificaciones que se preparan en grupo (cada etiqueta lleva a inscripción) y las clases 1 a 1; y la sección de estrategia (análisis de necesidades, plan y práctica real, con ejemplos). La elección queda en `?perfil=business|scholar`.
- `#/certificaciones` → catálogo de certificaciones con filtro por camino (`?para=business|scholar`) y un botón *Inscribirme* en cada una. `#/cursos` redirige aquí.
- `#/uno-a-uno` → cómo funcionan las clases 1 a 1, para qué sirven y sus paquetes.
- `#/metodo` → cómo funciona y lo que distingue a la escuela.
- `#/diagnostico` → examen diagnóstico (24 preguntas, unos 10 minutos, con dos lecturas; en `src/test-nivel.jsx`), resultado con medidor y certificaciones recomendadas para ese nivel. Registra de forma anónima en `eventos`.
- `#/contratar` → proceso de inscripción. Los botones del sitio entran por aquí: `?curso=<id>` (por ejemplo `toefl-ibt`, `b2-first`) salta directo a elegir grupo de esa certificación (los muestra primero; si no hay, ofrece 1 a 1 o avisar) y `?servicio=particular` abre las clases 1 a 1 (`&clases=8` preselecciona el paquete).
- `#/entrar` (y `#/entrar/alumnos`, `/profesores`, `/administracion`) → inicio de sesión; en el menú del sitio es el botón **Acceso**.
- Para medir campañas, comparte `englishwithbeatriz.com/?src=fb-enero#/diagnostico`.

**Certificaciones:** `src/certificaciones.js` es la única lista (nombre, organismo, texto, familia; en `PERFILES`, lo que se sugiere a cada camino). Para dejar de ofrecer una, borra su línea y su `id` en `PERFILES`.
Un grupo abierto aparece en una certificación cuando el **nombre de su curso** contiene la `clave` de esa certificación; el botón
*Agregar los cursos que faltan* (Administración > Cursos) crea los cursos con esos nombres. El examen no está incluido en el precio
y así lo dicen el sitio y el contrato.
Datos de contacto y diferenciadores: `src/escuela.js`. Encabezado y pie: `src/pages/publico/Sitio.jsx`.
**Colores y tipografía** (blanco y azul oscuro; rojo y verde solo para errores, aciertos y vencimientos) están en el bloque `:root` al inicio de `src/styles.css`. Si cambias esas variables, el sitio y la plataforma se actualizan completos. Las plantillas de `supabase/plantillas_correo/` llevan sus colores escritos aparte.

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
- Una tarjeta por curso con barra de progreso (unidades terminadas / unidades de su grupo) y la unidad en la que van.
- **Unidades** de su grupo, cada una con sus objetivos, su material para descargar y sus tareas.
- **Anuncios**: sus próximas clases en línea con día, hora y cuenta regresiva (el botón *Conectarme a la clase* se
  destaca desde 15 minutos antes) y las fechas límite de tareas y exámenes.
- Tareas con estado (pendiente, vencida, entregada, calificada, con retraso), su plazo a la vista y botón para subir PDF o audio (máx. 25 MB).
  Los audios grabados en Bookaroo se exportan y se suben aquí. Pueden reemplazar el archivo mientras no esté calificado.
  Si el profesor cerró la entrega, ya no pueden subir nada.
- **Avance de lo entregado** por curso: barra de entregas hechas, calificadas, por entregar y vencidas.
- **Exámenes en línea** de opción múltiple: se presentan una sola vez y la calificación aparece al instante.
- Calificaciones de tareas y exámenes con comentarios del profesor y promedio sobre 10.
- Sus pagos pendientes.

**Profesores**
- Materiales: subir libros, hojas de trabajo y otros PDF a cada grupo (máx. 50 MB), opcionalmente ligados a una tarea.
- Sus grupos con avance y entregas por calificar.
- **Unidades** de cada grupo (también de los 1 a 1): quien imparte el grupo las crea, ordena, edita y marca como terminadas,
  les sube material y les asigna tareas. La administración las puede ver, no cambiar (salvo que sea quien imparte el grupo).
- **Bitácora de planeación**: por clase, fecha, unidad, objetivo, actividades y observaciones. No la ven los alumnos.
- Por grupo: agendar clases en línea, asignar tareas y crear exámenes.
- **Clases en línea** (meta: 3 por semana por curso): agenda una "semana tipo" (por ejemplo lun-mié-vie a las 6 pm durante
  4 semanas) o una clase suelta, con su enlace https. Ve cuántas lleva por semana ("2 de 3 agendadas · faltan 1"),
  y puede editar, cancelar, reactivar o quitar cada clase. Los alumnos las ven al instante.
- **Tareas**: al asignarlas fija el plazo (fecha y hora límite, desde cuándo abre, y si después del límite se aceptan
  entregas con retraso o se cierra la entrega) y puede adjuntar el PDF. Todo se hace en la pestaña *Tareas*.
- **Calificar a mano** las tareas entregables en esa misma pestaña: escuchar el audio o abrir el PDF, poner calificación
  y comentario, filtrar "solo por calificar" y ver quién no ha entregado. El profesor puede calificar aunque el plazo haya cerrado.
- **Exámenes automáticos**: captura preguntas de opción múltiple (2 a 6 opciones, una correcta, con peso), reordénalas,
  pega varias de golpe con un formato sencillo, publica el examen y el sistema califica solo al entregar el alumno.
  Ve resultados, % de acierto por pregunta y concede un nuevo intento si hace falta. También hay exámenes manuales (tabla de calificaciones).

**Administración**
- Prospectos: el embudo del diagnóstico (reemplaza a `panel.html`), por origen, y marcar inscritos.
- Pagos: cargos individuales o una mensualidad para todo un grupo, registrar pagos, ver vencidos; totales del mes.
- Usuarios: crear alumnos, profesores y administradores (por correo o con contraseña temporal), cambiar rol, desactivar,
  mandar el enlace de acceso por correo o generar otra contraseña temporal.
- **Cupos y espera**: cuántos alumnos hay inscritos y cuántos en espera, por curso y por grupo, con los nombres
  (inscritos, por confirmar su pago y lista de espera), lugares libres y cuántas clases en línea lleva cada grupo esta semana.
  Incluye una **lista de espera** para anotar a quien quiere entrar a un curso lleno, cambiar su estado y avisarle por WhatsApp.
- Cursos: crear y borrar cursos (las unidades ya no se capturan aquí).
- Grupos: crear grupos, asignar profesor y alumnos. En **Alumno 1 a 1** se le crea a un alumno su grupo de 1 con sus clases
  contratadas (no registra cobro); después se pueden sumar clases desde *Editar*.

## Puesta en marcha

1. **Base de datos.** En Supabase > SQL Editor corre, en este orden:
   `supabase/schema.sql`, `schema_v2.sql`, `schema_v3_aviso.sql`, `schema_v4_test.sql` `schema_v5_seguridad.sql`, `schema_v6_recursos.sql`, `schema_v7_inscripciones.sql`, `schema_v8_contratacion.sql`, `schema_v9_docencia.sql`, `schema_v10_unidades.sql` y `schema_v11_precio_a_convenir.sql`.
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
   Vuelve a correr el último comando cada vez que cambie `supabase/functions/crear-usuario` o `_shared/acceso.ts`.
   Los correos necesitan además el SMTP propio (ver "Cuentas y correos de acceso").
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
- El responsable y el domicilio vienen en `src/aviso.js`; `VITE_RESPONSABLE` y `VITE_DOMICILIO` (en `.env` o en los secretos del repo)
  los reemplazan. Sin `VITE_CORREO_PRIVACIDAD` no se muestra ningún correo: el aviso, el contrato y la página de pago remiten a WhatsApp.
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

### Cuentas y correos de acceso

**Qué manda correo.** Todo sale por el servicio de correo (SMTP) de tu proyecto de Supabase:

| Acción | Correo que recibe la persona |
|---|---|
| Se confirma el pago de un alumno nuevo (Inscripciones) | Invitación para crear su contraseña |
| Administración > Usuarios > *Crear usuario* con la casilla "Mandarle un correo…" marcada | Invitación para crear su contraseña |
| Administración > Usuarios > *Enviar enlace*; Inscripciones > *Reenviar correo* | Invitación (si aún no la usa) o enlace para recuperar la contraseña |
| Pantalla de acceso > "¿Olvidaste tu contraseña?" | Enlace para crear una contraseña nueva |

**Sin SMTP propio la plataforma no se rompe:** la cuenta se crea igual, la pantalla explica por qué no salió el
correo y entrega una contraseña temporal para mandarla por WhatsApp. Pero el correo incluido en Supabase es solo de
pruebas: únicamente escribe a los miembros de tu equipo y con un tope muy bajo por hora, así que para alumnos reales
hay que hacer esto **una sola vez** (unos 20 minutos):

1. **Servicio de correo.** Recomendado: [Resend](https://resend.com/docs/send-with-supabase-smtp) (también sirven Brevo,
   Postmark o el correo de Google Workspace de la escuela). Crea la cuenta, agrega el dominio `englishwithbeatriz.com`
   y copia en el panel donde compraste el dominio los registros DNS que te indique (SPF y DKIM; sin eso los correos
   caen en spam). Crea una *API key*. **Apaga el rastreo de clics y aperturas**: reescribe los enlaces y los rompe.
2. **Supabase > Authentication > Emails > SMTP Settings.** Activa *Enable custom SMTP* y llena: remitente
   `acceso@englishwithbeatriz.com`, nombre `English with Beatriz`, host `smtp.resend.com`, puerto `465`, usuario
   `resend`, contraseña = tu API key. La clave solo se pega ahí: no va en el repo, ni en `.env`, ni en un chat.
3. **Authentication > URL Configuration.** Site URL `https://englishwithbeatriz.com`; en Redirect URLs agrega
   `https://englishwithbeatriz.com/**`.
4. **Authentication > Emails > Templates.** Pega `supabase/plantillas_correo/invitacion.html` en *Invite user*
   (asunto: `Crea tu contraseña de English with Beatriz`) y `supabase/plantillas_correo/recuperar.html` en
   *Reset password* (asunto: `Restablece tu contraseña de English with Beatriz`). Los proyectos gratuitos creados desde el
   3 de junio de 2026 solo pueden editar plantillas con SMTP propio: por eso este paso va después del 2.
5. **Authentication > Rate Limits.** Con SMTP propio, el tope queda en 30 correos por hora; súbelo si vas a inscribir
   a muchos alumnos a la vez.
6. **Prueba.** En `#/entrar` escribe tu correo de administración y toca "¿Olvidaste tu contraseña?": el correo debe llegar
   en un minuto. Después crea un usuario de prueba (con otro correo tuyo) desde Administración > Usuarios.

**Si un correo no llega**
- La pantalla de Administración dice el motivo: *"solo envía a los miembros de tu equipo"* = falta el paso 2;
  *"límite de correos por hora"* = paso 5; *"ya se le mandó hace menos de un minuto"* = espera un momento.
- Revisa spam y que los registros DNS del paso 1 estén verificados en el servicio de correo.
- *"El enlace ya expiró o ya se usó"*: los enlaces son de un solo uso y algunos correos de empresa los abren para
  escanearlos y los gastan. Reenvía con *Enviar enlace*.
- La función `crear-usuario` con envío de correo ya está desplegada en el proyecto (28 de dic. de 2026) y la migración
  `schema_v9_docencia.sql` también está aplicada. Si cambias `crear-usuario` o `_shared/acceso.ts`, vuelve a desplegar:
  `supabase functions deploy crear-usuario`.

**Entrar hoy mismo sin correo** (por ejemplo, tu primer acceso de administración). En Supabase > SQL Editor corre esto
con tu correo y una contraseña que elijas (mínimo 8 caracteres; no la guardes en el repo):
```sql
update auth.users
set encrypted_password = crypt('ESCRIBE-AQUI-TU-CONTRASEÑA', gen_salt('bf')),
    email_confirmed_at = coalesce(email_confirmed_at, now())
where email = 'tu@correo.mx';
```
Después entra en `#/entrar/administracion` con ese correo y contraseña.

## Embudo de contratación (v8)

- `#/contratar`: el prospecto elige **preparación en grupo** ($1,500 MXN por mes) o **clases particulares 1 a 1**
  (precio a convenir). Grupal: elige grupo → datos → contrato → pago. 1 a 1: examen y diagnóstico de necesidades →
  datos → contrato → **registro sin pago**: se crea su cuenta y la escuela lo contacta para acordar clases y precio.
- El contrato (`src/contratos.js`, versión `CONTRATO_VERSION`) se llena con los datos del alumno y se guarda una copia
  exacta del texto aceptado en cada solicitud. Se puede imprimir o guardar como PDF. **Modelo para revisión legal.**
- Pago con tarjeta u OXXO (Stripe, cuando esté activo) o por **transferencia**: se genera un folio y la
  administración confirma el pago en Administración > Inscripciones.
- Las tarifas viven en la tabla `tarifas` (el servidor calcula los montos ahí). Los datos bancarios para
  transferencia van en `VITE_BANCO`, `VITE_TITULAR` y `VITE_CLABE`.
- 1 a 1: al registrarse se crea la cuenta, un grupo privado y un plan de 0 clases con el diagnóstico. En
  Inscripciones aparece como «por acordar»; acordado el precio, la administración anota las clases y asigna profesor en
  Grupos y crea el cargo en Pagos. El profesor ve el diagnóstico, escribe la estrategia y registra las clases
  impartidas; el alumno ve su estrategia y sus clases restantes.
- El registro sin pago es público, así que tiene topes (10 por hora y 30 por día) y nunca modifica una cuenta que ya
  exista: esos casos quedan como «Registro por revisar». Requiere `supabase/schema_v11_precio_a_convenir.sql` y
  desplegar la función `inscripcion`.
- Si no hay SMTP propio, la cuenta se crea sin correo y desde Inscripciones se genera una contraseña temporal que se
  manda por WhatsApp.

## Docencia, exámenes y cupos (v9)

Corre `supabase/schema_v9_docencia.sql` (después de v8; se puede volver a correr). **Sin esta migración las pantallas nuevas
no cargan**, porque la app ya pide las tablas y columnas nuevas.

- **Plazos de entrega.** `tareas.abre`, `tareas.fecha_limite` y `tareas.permitir_tarde`. Se hacen cumplir en la base
  (disparador sobre `entregas` y política del bucket `entregas`), no solo en la pantalla: un alumno no puede subir fuera de plazo
  aunque use otra herramienta. Profesores y administración no tienen esa restricción.
- **Clases en línea.** Tabla `clases_online` (hora de inicio, duración, tema, enlace, estado programada/cancelada). El enlace solo se
  acepta si empieza con `https://`. `grupos.clases_por_semana` (3 por defecto, editable en Administración > Grupos) es una **meta**
  que se le recuerda al profesor, no un tope.
- **Exámenes de opción múltiple.** `examen_preguntas`, `examen_opciones`, `examen_claves`, `examen_intentos` y `examen_respuestas`.
  La respuesta correcta vive en `examen_claves`, que el alumno **no puede leer**; la calificación se calcula en el servidor
  (`entregar_examen`) y se guarda en `calificaciones_examen`, así que promedios y boletas siguen funcionando. Cada alumno presenta una
  vez; el profesor puede dar otro intento. Con el examen ya contestado, sus preguntas dejan de editarse.
  Si en Ajustes se desactiva "mostrar respuestas correctas", el alumno solo ve su puntaje.
- **Formato para pegar varias preguntas:** una pregunta por bloque, separados por una línea en blanco; la primera línea es el
  enunciado y cada línea siguiente una opción. La correcta empieza con `*`:
  ```
  She ___ to school every day.
  go
  *goes
  going

  Capital of France?
  *Paris
  Rome
  ```
- **Cupos y espera.** Tabla `lista_espera` y vistas `ocupacion_cursos` y `ocupacion_grupos` (solo las ve la administración de su escuela).
  *Inscrito* = alumno dentro de un grupo activo. *En espera* = quien ya contrató y espera confirmar su pago (transferencia, OXXO)
  más quien está en la lista de espera.
