// Edge Function "stripe-webhook": Stripe avisa aquí cuando un pago se confirma.
// Se despliega con verify_jwt = false (Stripe no manda token de Supabase); la firma de Stripe se verifica aquí.
// Eventos a activar en Stripe: checkout.session.completed, checkout.session.async_payment_succeeded,
// checkout.session.async_payment_failed, checkout.session.expired
import { createClient } from "npm:@supabase/supabase-js@2";
import { completarInscripcion } from "../_shared/inscribir.ts";

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");

async function firmaValida(payload: string, cabecera: string | null, secreto: string) {
  if (!cabecera) return false;
  const partes = Object.fromEntries(cabecera.split(",").map((p) => p.split("=") as [string, string]));
  const t = partes["t"];
  const firmas = cabecera.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !firmas.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false; // máximo 5 minutos de diferencia
  const llave = await crypto.subtle.importKey("raw", enc.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const esperada = hex(await crypto.subtle.sign("HMAC", llave, enc.encode(`${t}.${payload}`)));
  return firmas.some((f) => f.length === esperada.length && [...f].every((c, i) => c === esperada[i]));
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Método no permitido", { status: 405 });
  const secreto = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  if (!secreto) return new Response("Webhook sin configurar", { status: 503 });

  const payload = await req.text();
  if (!(await firmaValida(payload, req.headers.get("stripe-signature"), secreto))) {
    return new Response("Firma inválida", { status: 400 });
  }
  const evento = JSON.parse(payload);
  const ses = evento?.data?.object ?? {};
  const solicitudId = ses?.metadata?.solicitud_id || ses?.client_reference_id;
  if (!solicitudId) return new Response("ok");

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const metodo = (ses.payment_method_types ?? []).includes("oxxo") && ses.payment_status !== "paid" ? "oxxo" : null;

  try {
    switch (evento.type) {
      case "checkout.session.completed":
        if (ses.payment_status === "paid") {
          await completarInscripcion(db, solicitudId, "tarjeta", ses.id);
        } else {
          // OXXO: el alumno ya tiene su ficha; falta que pague en tienda
          await db.from("solicitudes_inscripcion").update({ estado: "esperando_pago", metodo: metodo ?? "oxxo" })
            .eq("id", solicitudId).eq("estado", "pendiente");
        }
        break;
      case "checkout.session.async_payment_succeeded":
        await completarInscripcion(db, solicitudId, "oxxo", ses.id);
        break;
      case "checkout.session.async_payment_failed":
        await db.from("solicitudes_inscripcion").update({ estado: "cancelada" }).eq("id", solicitudId).in("estado", ["pendiente", "esperando_pago"]);
        break;
      case "checkout.session.expired":
        await db.from("solicitudes_inscripcion").update({ estado: "expirada" }).eq("id", solicitudId).eq("estado", "pendiente");
        break;
    }
  } catch (e) {
    // El error queda guardado en la solicitud; la administración puede reintentar desde el panel.
    console.error("Error al procesar inscripción", solicitudId, (e as Error).message);
  }
  return new Response("ok");
});
