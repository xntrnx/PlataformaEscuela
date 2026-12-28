// Lógica compartida para dar acceso a una cuenta por correo.
// Si el correo no sale (sin SMTP propio, límite por hora, dirección no autorizada), la cuenta se crea igual
// y se avisa por qué, para que la administración mande el acceso por WhatsApp con una contraseña temporal.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export const sitio = () => (Deno.env.get("SITE_URL") || "https://englishwithbeatriz.com").replace(/\/$/, "");

export function generarClave() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(r, (n) => abc[n % abc.length]).join("");
}

// Traduce el error del servicio de correo a algo que la administración pueda entender y resolver
export function explicarErrorCorreo(msg: string): string {
  const m = (msg || "").toLowerCase();
  if (m.includes("not authorized") || m.includes("not_authorized"))
    return "El correo de prueba de Supabase solo envía a los miembros de tu equipo. Conecta el correo propio de la escuela (SMTP) para escribirle a cualquier persona.";
  if (m.includes("rate limit") || m.includes("too many"))
    return "Se alcanzó el límite de correos por hora. Espera un rato o conecta el correo propio de la escuela (SMTP) para subir el límite.";
  if (m.includes("after") && m.includes("second"))
    return "Ya se le mandó un correo hace menos de un minuto. Espera un momento antes de reenviarlo.";
  if (m.includes("redirect"))
    return "La dirección del sitio no está permitida en Supabase (Authentication > URL Configuration).";
  return "No se pudo enviar el correo" + (msg ? ` (${msg})` : "") + ". Revisa la configuración de correo en Supabase.";
}

// Invita por correo a una cuenta NUEVA (quien llama ya verificó que el correo no existe).
// Si el correo no sale, deja la cuenta creada, sin contraseña, y devuelve el motivo.
export async function invitarPorCorreo(db: SupabaseClient, email: string, nombre: string) {
  const inv = await db.auth.admin.inviteUserByEmail(email, { redirectTo: sitio() + "/", data: { nombre } });
  if (!inv.error && inv.data?.user) return { id: inv.data.user.id as string, correoEnviado: true, motivo: undefined as string | undefined };
  const motivo = explicarErrorCorreo(inv.error?.message ?? "");
  // Si el servicio de correo falló a medias, la cuenta pudo quedar creada: se reutiliza en vez de duplicarla
  const { data: existente } = await db.rpc("usuario_por_correo", { correo: email });
  if (existente) return { id: existente as string, correoEnviado: false, motivo };
  const nuevo = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { nombre } });
  if (nuevo.error || !nuevo.data?.user) throw new Error(nuevo.error?.message ?? "No se pudo crear la cuenta");
  return { id: nuevo.data.user.id as string, correoEnviado: false, motivo };
}

// Manda a una cuenta existente el correo para que cree o recupere su contraseña.
// Si todavía no acepta su invitación se le reenvía la invitación; si ya la aceptó, el enlace de recuperación.
export async function enviarEnlaceAcceso(db: SupabaseClient, usuario: { email: string; email_confirmed_at?: string | null }) {
  const r = usuario.email_confirmed_at
    ? await db.auth.resetPasswordForEmail(usuario.email, { redirectTo: sitio() + "/" })
    : await db.auth.admin.inviteUserByEmail(usuario.email, { redirectTo: sitio() + "/" });
  if (r.error) throw new Error(explicarErrorCorreo(r.error.message));
}
