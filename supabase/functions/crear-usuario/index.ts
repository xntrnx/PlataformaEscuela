// Edge Function: el administrador crea alumnos y profesores (o les reinicia la contraseña).
// Despliegue:  supabase functions deploy crear-usuario
// Usa la service role key que Supabase inyecta en el entorno; nunca llega al navegador.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

function generarClave() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const r = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(r, (n) => abc[n % abc.length]).join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: "No autorizado" }, 401);

  const { data: yo } = await admin.from("perfiles").select("rol, escuela, activo").eq("id", who.user.id).single();
  if (!yo || yo.rol !== "admin" || !yo.activo) return json({ error: "Solo administradores" }, 403);

  let body: Record<string, string>;
  try { body = await req.json(); } catch { return json({ error: "Datos inválidos" }, 400); }

  // Reiniciar contraseña de un usuario de la misma escuela
  if (body.accion === "reiniciar") {
    const { data: p } = await admin.from("perfiles").select("escuela").eq("id", body.id).single();
    if (!p || p.escuela !== yo.escuela) return json({ error: "Usuario no encontrado" }, 404);
    const password = generarClave();
    const { error } = await admin.auth.admin.updateUserById(body.id, { password });
    if (error) return json({ error: error.message }, 400);
    return json({ password });
  }

  // Crear usuario nuevo
  const email = String(body.email ?? "").trim().toLowerCase();
  const nombre = String(body.nombre ?? "").trim().slice(0, 80);
  const rol = String(body.rol ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Correo inválido" }, 400);
  if (!nombre) return json({ error: "Falta el nombre" }, 400);
  if (!["alumno", "profesor", "admin"].includes(rol)) return json({ error: "Rol inválido" }, 400);

  const password = generarClave();
  const { data: nuevo, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !nuevo?.user) return json({ error: error?.message ?? "No se pudo crear" }, 400);

  const { error: e2 } = await admin.from("perfiles").insert({ id: nuevo.user.id, escuela: yo.escuela, rol, nombre });
  if (e2) {
    await admin.auth.admin.deleteUser(nuevo.user.id);
    return json({ error: e2.message }, 400);
  }
  return json({ id: nuevo.user.id, password });
});
