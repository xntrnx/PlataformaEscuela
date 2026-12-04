// Edge Function "inscripcion"
//  - accion "checkout" (pública): crea la solicitud y la sesión de pago de Stripe; devuelve la URL de pago.
//  - accion "manual" (solo admin): inscribe a alguien que pagó en efectivo o por transferencia.
//  - accion "reintentar" (solo admin): vuelve a procesar una inscripción pagada que tuvo un error.
// Se despliega con verify_jwt = false porque los prospectos todavía no tienen cuenta; las acciones de admin
// validan el token aquí mismo.
import { createClient } from "npm:@supabase/supabase-js@2";
import { completarInscripcion, cors, json, sitio } from "../_shared/inscribir.ts";

const db = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const limpiar = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
const correoOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
const METODOS = ["efectivo", "transferencia", "tarjeta", "oxxo", "otro"];

async function adminDe(req: Request, cliente: ReturnType<typeof db>) {
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data } = await cliente.auth.getUser(token);
  if (!data?.user) return null;
  const { data: yo } = await cliente.from("perfiles").select("rol, escuela, activo").eq("id", data.user.id).single();
  return yo && yo.rol === "admin" && yo.activo ? yo : null;
}

async function grupoAbierto(cliente: ReturnType<typeof db>, grupoId: string) {
  const { data: g } = await cliente.from("grupos")
    .select("id, nombre, escuela, precio, cupo, activo, inscripcion_abierta, curso:cursos(nombre), grupo_alumnos(alumno_id)")
    .eq("id", grupoId).maybeSingle();
  return g;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Datos inválidos" }, 400); }
  const cliente = db();

  // ---------- Pago en línea ----------
  if (body.accion === "checkout") {
    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (!stripeKey) return json({ error: "pagos_no_configurados" }, 503);

    const nombre = limpiar(body.nombre, 80), email = limpiar(body.email, 200).toLowerCase();
    const telefono = limpiar(body.telefono, 20).replace(/\D/g, "");
    const sesion = /^[A-HJ-NP-Z2-9]{5}$/.test(String(body.sesion ?? "")) ? String(body.sesion) : null;
    if (nombre.length < 2) return json({ error: "Escribe tu nombre completo" }, 400);
    if (!correoOk(email)) return json({ error: "Revisa tu correo" }, 400);
    if (telefono && !/^[0-9]{10,13}$/.test(telefono)) return json({ error: "Revisa tu número de WhatsApp (10 dígitos)" }, 400);
    if (body.acepto !== true) return json({ error: "Debes aceptar el aviso de privacidad" }, 400);

    const g = await grupoAbierto(cliente, limpiar(body.grupo_id, 40));
    if (!g || !g.activo || !g.inscripcion_abierta || g.precio == null) return json({ error: "Ese grupo ya no tiene inscripciones abiertas" }, 409);
    if (g.cupo && g.grupo_alumnos.length >= g.cupo) return json({ error: "Ese grupo ya está lleno" }, 409);

    // Freno simple contra abuso: máximo 5 intentos por correo por hora
    const hace1h = new Date(Date.now() - 3600e3).toISOString();
    const { count } = await cliente.from("solicitudes_inscripcion").select("id", { count: "exact", head: true }).eq("email", email).gte("creado", hace1h);
    if ((count ?? 0) >= 5) return json({ error: "Demasiados intentos. Espera un poco o escríbenos por WhatsApp." }, 429);

    const { data: sol, error: es } = await cliente.from("solicitudes_inscripcion").insert({
      escuela: g.escuela, grupo_id: g.id, nombre, email, telefono: telefono || null, sesion, monto: g.precio,
    }).select("id").single();
    if (es || !sol) return json({ error: "No se pudo iniciar la inscripción" }, 500);

    const base = sitio();
    const p = new URLSearchParams();
    p.set("mode", "payment");
    p.set("locale", "es-419");
    p.set("customer_email", email);
    p.set("client_reference_id", sol.id);
    p.set("metadata[solicitud_id]", sol.id);
    p.set("payment_intent_data[metadata][solicitud_id]", sol.id);
    p.set("success_url", `${base}/#/inscripcion/gracias`);
    p.set("cancel_url", `${base}/#/inscripcion`);
    p.set("payment_method_types[0]", "card");
    p.set("payment_method_types[1]", "oxxo");
    p.set("payment_method_options[oxxo][expires_after_days]", "3");
    p.set("line_items[0][quantity]", "1");
    p.set("line_items[0][price_data][currency]", "mxn");
    p.set("line_items[0][price_data][unit_amount]", String(Math.round(Number(g.precio) * 100)));
    p.set("line_items[0][price_data][product_data][name]", `Inscripción · ${g.curso?.nombre ?? ""} · ${g.nombre}`.slice(0, 200));
    const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: p,
    });
    const ses = await r.json();
    if (!r.ok) {
      await cliente.from("solicitudes_inscripcion").update({ estado: "error", error: String(ses?.error?.message ?? "Stripe").slice(0, 500) }).eq("id", sol.id);
      return json({ error: "No se pudo abrir el pago. Intenta de nuevo o escríbenos por WhatsApp." }, 502);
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
    const g = await grupoAbierto(cliente, limpiar(body.grupo_id, 40));
    if (!g || g.escuela !== yo.escuela) return json({ error: "Grupo no encontrado" }, 404);

    const { data: sol, error: es } = await cliente.from("solicitudes_inscripcion").insert({
      escuela: yo.escuela, grupo_id: g.id, nombre, email, telefono: telefono || null, monto,
    }).select("id").single();
    if (es || !sol) return json({ error: es?.message ?? "No se pudo registrar" }, 400);
    try {
      const r = await completarInscripcion(cliente, sol.id, metodo, limpiar(body.referencia, 200) || null);
      return json({ ok: true, ...r });
    } catch (e) { return json({ error: (e as Error).message }, 400); }
  }

  if (body.accion === "reintentar") {
    const { data: s } = await cliente.from("solicitudes_inscripcion").select("id, escuela, estado, metodo, stripe_session_id").eq("id", limpiar(body.solicitud_id, 40)).maybeSingle();
    if (!s || s.escuela !== yo.escuela) return json({ error: "Solicitud no encontrada" }, 404);
    if (s.estado !== "error" || !s.metodo) return json({ error: "Solo se reintentan inscripciones pagadas que fallaron" }, 400);
    try {
      return json({ ok: true, ...(await completarInscripcion(cliente, s.id, s.metodo, s.stripe_session_id)) });
    } catch (e) { return json({ error: (e as Error).message }, 400); }
  }

  return json({ error: "Acción desconocida" }, 400);
});
