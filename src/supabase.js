import { createClient } from "@supabase/supabase-js";

// Valores públicos del proyecto de English with Beatriz. La clave "publishable" está hecha para ir
// en el navegador: lo que protege los datos son las reglas de acceso (RLS) de la base.
// Si defines VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY en el .env o en los secretos del repo, esos ganan.
const url = import.meta.env.VITE_SUPABASE_URL || "https://dotbjwmucsozsoctvzpu.supabase.co";
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_HrR7ISSGqWj_9wN14JgZow_-M_YDn4R";

export const configurado = Boolean(url && key);
// detectSessionInUrl desactivado: los enlaces de correo traen el token en el "#", que choca con el
// HashRouter. Los procesamos a mano en procesarEnlaceDeCorreo() antes de montar la app.
export const supabase = configurado ? createClient(url, key, { auth: { detectSessionInUrl: false } }) : null;
export const ESCUELA_NOMBRE = import.meta.env.VITE_ESCUELA_NOMBRE || "English with Beatriz";

// Lanza el error de Supabase para que lo atrape quien llama
export async function q(promesa) {
  const { data, error } = await promesa;
  if (error) throw new Error(error.message);
  return data;
}

export async function urlArchivo(ruta) {
  const { data, error } = await supabase.storage.from("entregas").createSignedUrl(ruta, 60 * 60);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

// Si la página se abrió desde un correo de Supabase (invitación o recuperar contraseña),
// guarda la sesión y manda a la pantalla para crear contraseña.
export async function procesarEnlaceDeCorreo() {
  const h = window.location.hash;
  if (!/access_token=|error_description=/.test(h)) return;
  const p = new URLSearchParams(h.replace(/^#\/?/, ""));
  const limpiar = (ruta) => window.history.replaceState(null, "", window.location.pathname + window.location.search + "#" + ruta);
  if (p.get("error_description")) {
    try { sessionStorage.setItem("aviso_acceso", "El enlace ya expiró o ya se usó. Pide uno nuevo con “¿Olvidaste tu contraseña?”."); } catch { /* sin almacenamiento */ }
    return limpiar("/entrar");
  }
  const { error } = await supabase.auth.setSession({ access_token: p.get("access_token"), refresh_token: p.get("refresh_token") });
  const tipo = p.get("type");
  limpiar(!error && ["invite", "recovery", "signup", "magiclink"].includes(tipo) ? "/crear-contrasena" : "/");
}

// Explica en español por qué no salió un correo de acceso (pantallas que ve el alumno)
export function errorDeCorreo(error) {
  const m = String(error?.message ?? "").toLowerCase();
  if (error?.status === 429 || m.includes("rate limit") || m.includes("too many") || m.includes("security purposes"))
    return "Ya se pidió un correo hace poco. Espera unos minutos y vuelve a intentar.";
  if (m.includes("not authorized"))
    return "Todavía no podemos mandarte correos automáticos. Escríbenos por WhatsApp y te damos tu acceso.";
  return "No pudimos mandar el correo. Intenta de nuevo en unos minutos o escríbenos por WhatsApp.";
}

export const SITIO = (import.meta.env.VITE_SITIO_URL || window.location.origin + window.location.pathname).replace(/\/$/, "");
