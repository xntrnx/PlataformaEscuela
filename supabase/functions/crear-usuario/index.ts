// Edge Function: el administrador crea alumnos y profesores, les reinicia la contraseña o les manda su acceso por correo.
// Despliegue:  supabase functions deploy crear-usuario
// Usa la service role key que Supabase inyecta en el entorno; nunca llega al navegador.
//
// Acciones (todas solo para administración):
//   crear (por defecto)  { email, nombre, rol, enviar_correo? }
//        enviar_correo = true  → la persona recibe un correo para crear su contraseña. Si el correo no sale,
//                                se crea con contraseña temporal y se devuelve el motivo (correoEnviado: false).
//        sin enviar_correo     → se crea con contraseña temporal (como antes).
//   reiniciar            { id }  → contraseña temporal nueva.
//   enviar_enlace        { id }  → correo para crear o recuperar la contraseña de una cuenta existente.
import { createClient } from "npm:@supabase/supabase-js@2";
import { enviarEnlaceAcceso, generarClave, invitarPorCorreo } from "../_shared/acceso.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: "No autorizado" }, 401);

  const { data: yo } = await admin.from("perfiles").select("rol, escuela, activo").eq("id", who.user.id).single();
  if (!yo || yo.rol !== "admin" || !yo.activo) return json({ error: "Solo administradores" }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Datos inválidos" }, 400); }

  // Usuario de la misma escuela que el administrador
  const delaEscuela = async (id: unknown) => {
    const { data: p } = await admin.from("perfiles").select("escuela").eq("id", String(id ?? "")).single();
    return Boolean(p && p.escuela === yo.escuela);
  };

  // Reiniciar contraseña de un usuario de la misma escuela
  if (body.accion === "reiniciar") {
    if (!(await delaEscuela(body.id))) return json({ error: "Usuario no encontrado" }, 404);
    const password = generarClave();
    const { error } = await admin.auth.admin.updateUserById(String(body.id), { password });
    if (error) return json({ error: error.message }, 400);
    return json({ password });
  }

  // Mandar por correo el enlace para crear o recuperar la contraseña
  if (body.accion === "enviar_enlace") {
    if (!(await delaEscuela(body.id))) return json({ error: "Usuario no encontrado" }, 404);
    const { data: u } = await admin.auth.admin.getUserById(String(body.id));
    if (!u?.user?.email) return json({ error: "Usuario no encontrado" }, 404);
    try { await enviarEnlaceAcceso(admin, { email: u.user.email, email_confirmed_at: u.user.email_confirmed_at }); }
    catch (e) { return json({ error: (e as Error).message }, 400); }
    return json({ ok: true, correo: u.user.email });
  }

  // Crear usuario nuevo
  const email = String(body.email ?? "").trim().toLowerCase();
  const nombre = String(body.nombre ?? "").trim().slice(0, 80);
  const rol = String(body.rol ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "Correo inválido" }, 400);
  if (!nombre) return json({ error: "Falta el nombre" }, 400);
  if (!["alumno", "profesor", "admin"].includes(rol)) return json({ error: "Rol inválido" }, 400);
  const { data: yaExiste } = await admin.rpc("usuario_por_correo", { correo: email });
  if (yaExiste) return json({ error: "Ese correo ya tiene una cuenta en la plataforma" }, 400);

  let id: string;
  let password: string | null = null;
  let correoEnviado = false;
  let motivoCorreo: string | undefined;

  if (body.enviar_correo === true) {
    let r;
    try { r = await invitarPorCorreo(admin, email, nombre); } catch (e) { return json({ error: (e as Error).message }, 400); }
    id = r.id; correoEnviado = r.correoEnviado; motivoCorreo = r.motivo;
    if (!correoEnviado) {
      // Sin correo, la persona necesita una contraseña temporal para poder entrar
      password = generarClave();
      const { error } = await admin.auth.admin.updateUserById(id, { password, email_confirm: true });
      if (error) { await admin.auth.admin.deleteUser(id); return json({ error: error.message }, 400); }
    }
  } else {
    password = generarClave();
    const { data: nuevo, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !nuevo?.user) return json({ error: error?.message ?? "No se pudo crear" }, 400);
    id = nuevo.user.id;
  }

  const { error: e2 } = await admin.from("perfiles").insert({ id, escuela: yo.escuela, rol, nombre });
  if (e2) {
    await admin.auth.admin.deleteUser(id);
    return json({ error: e2.message }, 400);
  }
  return json({ id, password, correoEnviado, motivoCorreo });
});
