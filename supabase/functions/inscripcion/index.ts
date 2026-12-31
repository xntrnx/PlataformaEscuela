// Edge Function "inscripcion" (verify_jwt = false: los prospectos todavía no tienen cuenta)
//  Públicas:
//   - "config":   dice si el pago en línea (Stripe) está activo.
//   - "checkout": registra la contratación de un grupo con su contrato aceptado y abre el pago de Stripe.
//   - "reservar": registra la contratación de un grupo con su contrato y queda esperando transferencia.
//   - "registrar": alta de un alumno 1 a 1 sin pago (crea su cuenta); el precio se acuerda después.
//  Solo administración (valida el token aquí):
//   - "manual":     inscribe a quien pagó en efectivo o transferencia sin pasar por el embudo.
//   - "confirmar":  confirma una transferencia recibida y completa la inscripción.
//   - "reintentar": vuelve a procesar una inscripción pagada que tuvo un error.
import { createClient } from "npm:@supabase/supabase-js@2";
import { altaSinPago, completarInscripcion, cors, json, sitio } from "../_shared/inscribir.ts";

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
type Db = ReturnType<typeof db>;
const ESCUELA_PUBLICA = Deno.env.get("ESCUELA_CODIGO") || "EWB";
const limpiar = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const correoOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const METODOS = ["efectivo", "transferencia", "tarjeta", "oxxo", "otro"];
// "registrar" crea cuentas sin cobrar: topes para que nadie lo use para llenar la plataforma o mandar correos en masa
const REGISTROS_POR_HORA = 10, REGISTROS_POR_DIA = 30;

async function adminDe(req: Request, cliente: Db) {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data } = await cliente.auth.getUser(token);
  if (!data?.user) return null;
  const { data: yo } = await cliente.from("perfiles").select("rol, escuela, activo").eq("id", data.user.id).single();
  return yo && yo.rol === "admin" && yo.activo ? yo : null;
}

// Datos de quien contrata o se registra: contacto, contrato aceptado y diagnóstico
async function prepararDatos(cliente: Db, body: Record<string, unknown>) {
  const nombre = limpiar(body.nombre, 80), email = limpiar(body.email, 200).toLowerCase();
  const telefono = limpiar(body.telefono, 20).replace(/\D/g, "");
  const tutor = limpiar(body.tutor, 80) || null;
  const sesion = /^[A-HJ-NP-Z2-9]{5}$/.test(String(body.sesion ?? "")) ? String(body.sesion) : null;
  if (nombre.length < 2) throw new Error("Escribe el nombre completo del alumno");
  if (!correoOk(email)) throw new Error("Revisa el correo");
  if (!/^[0-9]{10,13}$/.test(telefono)) throw new Error("Revisa el número de WhatsApp (10 dígitos)");
  if (body.acepto_contrato !== true || body.acepto_aviso !== true) throw new Error("Debes aceptar el contrato y el aviso de privacidad");
  const contratoTexto = limpiar(body.contrato_texto, 40000);
  const contratoVersion = limpiar(body.contrato_version, 40);
  if (contratoTexto.length < 500 || !contratoVersion) throw new Error("Falta el contrato aceptado");

  const hace1h = new Date(Date.now() - 3600e3).toISOString();
  const { count } = await cliente.from("solicitudes_inscripcion").select("id", { count: "exact", head: true }).eq("email", email).gte("creado", hace1h);
  if ((count ?? 0) >= 5) throw new Error("Demasiados intentos. Espera un poco o escríbenos.");

  // Examen diagnóstico (todos) y, en clases 1 a 1, las necesidades del alumno
  const diagnostico = body.diagnostico && typeof body.diagnostico === "object"
    ? JSON.parse(JSON.stringify(body.diagnostico).slice(0, 20000)) : null;
  return {
    diagnostico, nombre, email, telefono, tutor_nombre: tutor, sesion,
    contrato_version: contratoVersion, contrato_texto: contratoTexto, contrato_aceptado: new Date().toISOString(),
  };
}

// Valida el grupo elegido y toma el precio de la base
async function prepararContratacion(cliente: Db, body: Record<string, unknown>) {
  if (body.tipo === "particular") throw new Error("Las clases 1 a 1 ya no se pagan en línea. Recarga la página para registrarte.");
  const { data: g } = await cliente.from("grupos")
    .select("id, nombre, escuela, precio, cupo, activo, inscripcion_abierta, tipo, curso:cursos(nombre), grupo_alumnos(alumno_id)")
    .eq("id", limpiar(body.grupo_id, 40)).maybeSingle();
  if (!g || g.tipo !== "grupal" || !g.activo || !g.inscripcion_abierta || g.precio == null) throw new Error("Ese grupo ya no tiene inscripciones abiertas");
  if (g.cupo && g.grupo_alumnos.length >= g.cupo) throw new Error("Ese grupo ya está lleno");
  const monto = Number(g.precio);
  // El contrato que vio el alumno debe tener el mismo total que calculamos aquí
  if (Math.abs(Number(body.total) - monto) > 0.009) throw new Error("El precio cambió mientras contratabas. Recarga la página y revisa el contrato de nuevo.");
  const datos = await prepararDatos(cliente, body);
  const fila = { ...datos, escuela: g.escuela as string, tipo: "grupal", grupo_id: g.id as string, clases: null, monto };
  return { fila, monto, descripcion: `Mensualidad · ${(g.curso as { nombre?: string })?.nombre ?? ""} · ${g.nombre}` };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Datos inválidos" }, 400); }
  const cliente = db();
  const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");

  if (body.accion === "config") return json({ stripe: Boolean(stripeKey) });

  // ---------- Alta 1 a 1 sin pago ----------
  if (body.accion === "registrar") {
    let datos;
    try { datos = await prepararDatos(cliente, body); } catch (e) { return json({ error: (e as Error).message }, 400); }
    for (const [horas, tope] of [[1, REGISTROS_POR_HORA], [24, REGISTROS_POR_DIA]]) {
      const desde = new Date(Date.now() - horas * 3600e3).toISOString();
      const { count, error } = await cliente.from("solicitudes_inscripcion").select("id", { count: "exact", head: true })
        .eq("escuela", ESCUELA_PUBLICA).eq("tipo", "particular").gte("creado", desde);
      if (error || (count ?? 0) >= tope) return json({ error: "Ahora mismo no podemos registrarte en línea. Escríbenos por WhatsApp y te damos de alta." }, 429);
    }
    const { data: sol, error } = await cliente.from("solicitudes_inscripcion")
      .insert({ ...datos, escuela: ESCUELA_PUBLICA, tipo: "particular", grupo_id: null, clases: null, monto: 0, estado: "registrada" })
      .select("id, escuela, tipo, grupo_id, clases, diagnostico, nombre, email, telefono, sesion, monto, estado").single();
    if (error || !sol) return json({ error: "No se pudo completar el registro. Intenta de nuevo o escríbenos." }, 500);
    await altaSinPago(cliente, sol);
    // Misma respuesta exista o no el correo: no revelamos quién tiene cuenta
    return json({ folio: sol.id.slice(0, 8) });
  }

  // ---------- Contratación de un grupo desde el embudo ----------
  if (body.accion === "checkout" || body.accion === "reservar") {
    let prep;
    try { prep = await prepararContratacion(cliente, body); } catch (e) { return json({ error: (e as Error).message }, 400); }

    if (body.accion === "reservar") {
      const { data: sol, error } = await cliente.from("solicitudes_inscripcion")
        .insert({ ...prep.fila, estado: "esperando_pago", metodo: "transferencia" }).select("id").single();
      if (error || !sol) return json({ error: "No se pudo registrar la contratación" }, 500);
      return json({ folio: sol.id.slice(0, 8), monto: prep.monto });
    }

    if (!stripeKey) return json({ error: "El pago con tarjeta todavía no está activo. Elige transferencia." }, 503);
    const { data: sol, error: es } = await cliente.from("solicitudes_inscripcion").insert(prep.fila).select("id").single();
    if (es || !sol) return json({ error: "No se pudo iniciar la contratación" }, 500);

    const base = sitio();
    const p = new URLSearchParams();
    p.set("mode", "payment");
    p.set("locale", "es-419");
    p.set("customer_email", prep.fila.email);
    p.set("client_reference_id", sol.id);
    p.set("metadata[solicitud_id]", sol.id);
    p.set("payment_intent_data[metadata][solicitud_id]", sol.id);
    p.set("success_url", `${base}/#/inscripcion/gracias`);
    p.set("cancel_url", `${base}/#/contratar`);
    p.set("payment_method_types[0]", "card");
    p.set("payment_method_types[1]", "oxxo");
    p.set("payment_method_options[oxxo][expires_after_days]", "3");
    p.set("line_items[0][quantity]", "1");
    p.set("line_items[0][price_data][currency]", "mxn");
    p.set("line_items[0][price_data][unit_amount]", String(Math.round(prep.monto * 100)));
    p.set("line_items[0][price_data][product_data][name]", prep.descripcion.slice(0, 200));
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST", headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" }, body: p,
    });
    const ses = await r.json();
    if (!r.ok) {
      await cliente.from("solicitudes_inscripcion").update({ estado: "error", error: String(ses?.error?.message ?? "Stripe").slice(0, 500) }).eq("id", sol.id);
      return json({ error: "No se pudo abrir el pago. Intenta de nuevo o elige transferencia." }, 502);
    }
    await cliente.from("solicitudes_inscripcion").update({ stripe_session_id: ses.id }).eq("id", sol.id);
    return json({ url: ses.url });
  }

  // ---------- Acciones de administración ----------
  const yo = await adminDe(req, cliente);
  if (!yo) return json({ error: "Solo administradores" }, 403);

  if (body.accion === "manual") {
    const nombre = limpiar(body.nombre, 80), email = limpiar(body.email, 200).toLowerCase();
    const telefono = limpiar(body.telefono, 20).replace(/\D/g, "");
    const metodo = String(body.metodo ?? "");
    const monto = Number(body.monto);
    if (nombre.length < 2 || !correoOk(email)) return json({ error: "Nombre y correo son obligatorios" }, 400);
    if (telefono && !/^[0-9]{10,13}$/.test(telefono)) return json({ error: "Teléfono inválido (10 dígitos)" }, 400);
    if (!METODOS.includes(metodo)) return json({ error: "Método de pago inválido" }, 400);
    if (!(monto >= 0)) return json({ error: "Monto inválido" }, 400);
    const { data: g } = await cliente.from("grupos").select("id, escuela, tipo").eq("id", limpiar(body.grupo_id, 40)).maybeSingle();
    if (!g || g.escuela !== yo.escuela || g.tipo !== "grupal") return json({ error: "Grupo no encontrado" }, 404);
    const { data: sol, error: es } = await cliente.from("solicitudes_inscripcion")
      .insert({ escuela: yo.escuela, tipo: "grupal", grupo_id: g.id, nombre, email, telefono: telefono || null, monto }).select("id").single();
    if (es || !sol) return json({ error: es?.message ?? "No se pudo registrar" }, 400);
    try { return json({ ok: true, ...(await completarInscripcion(cliente, sol.id, metodo, limpiar(body.referencia, 200) || null)) }); }
    catch (e) { return json({ error: (e as Error).message }, 400); }
  }

  if (body.accion === "confirmar" || body.accion === "reintentar") {
    const { data: s } = await cliente.from("solicitudes_inscripcion").select("id, escuela, estado, metodo, stripe_session_id").eq("id", limpiar(body.solicitud_id, 40)).maybeSingle();
    if (!s || s.escuela !== yo.escuela) return json({ error: "Solicitud no encontrada" }, 404);
    if (body.accion === "confirmar" && !(s.estado === "esperando_pago" && s.metodo === "transferencia")) return json({ error: "Esta solicitud no está esperando transferencia" }, 400);
    if (body.accion === "reintentar" && !(s.estado === "error" && s.metodo)) return json({ error: "Solo se reintentan contrataciones pagadas que fallaron" }, 400);
    const referencia = limpiar(body.referencia, 200) || s.stripe_session_id || null;
    try { return json({ ok: true, ...(await completarInscripcion(cliente, s.id, s.metodo, referencia)) }); }
    catch (e) { return json({ error: (e as Error).message }, 400); }
  }

  return json({ error: "Acción desconocida" }, 400);
});
