// Lógica compartida: completar una inscripción ya pagada.
// Crea (o reutiliza) la cuenta del alumno, lo mete al grupo, registra el pago,
// marca al prospecto como inscrito y le manda el correo para crear su contraseña.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const sitio = () => (Deno.env.get("SITE_URL") || "https://englishwithbeatriz.com").replace(/\/$/, "");

type Solicitud = {
  id: string; escuela: string; grupo_id: string; nombre: string; email: string;
  telefono: string | null; sesion: string | null; monto: number; estado: string;
};

export async function completarInscripcion(db: SupabaseClient, solicitudId: string, metodo: string, referencia: string | null) {
  // Candado: solo una ejecución pasa de pendiente/esperando a procesando (los webhooks pueden repetirse)
  const { data: tomadas, error: e0 } = await db.from("solicitudes_inscripcion")
    .update({ estado: "procesando", metodo })
    .eq("id", solicitudId).in("estado", ["pendiente", "esperando_pago", "error"])
    .select("id, escuela, grupo_id, nombre, email, telefono, sesion, monto, estado");
  if (e0) throw new Error(e0.message);
  if (!tomadas?.length) return { yaProcesada: true };
  const s = tomadas[0] as Solicitud;

  try {
    const { data: grupo } = await db.from("grupos").select("nombre, escuela").eq("id", s.grupo_id).single();
    if (!grupo || grupo.escuela !== s.escuela) throw new Error("Grupo no encontrado");

    let alumnoId = (await db.rpc("usuario_por_correo", { correo: s.email })).data as string | null;
    let correoEnviado = false;
    if (!alumnoId) {
      const { data, error } = await db.auth.admin.inviteUserByEmail(s.email, { redirectTo: sitio() + "/", data: { nombre: s.nombre } });
      if (error || !data?.user) throw new Error("No se pudo crear la cuenta: " + (error?.message ?? ""));
      alumnoId = data.user.id;
      correoEnviado = true;
    }

    const { data: perfil } = await db.from("perfiles").select("id, escuela, rol").eq("id", alumnoId).maybeSingle();
    if (!perfil) {
      const { error } = await db.from("perfiles").insert({ id: alumnoId, escuela: s.escuela, rol: "alumno", nombre: s.nombre });
      if (error) throw new Error(error.message);
    } else if (perfil.escuela !== s.escuela) {
      throw new Error("Ese correo ya pertenece a otra escuela");
    } else {
      await db.from("perfiles").update({ activo: true }).eq("id", alumnoId);
    }

    await db.from("grupo_alumnos").upsert({ grupo_id: s.grupo_id, alumno_id: alumnoId }, { onConflict: "grupo_id,alumno_id", ignoreDuplicates: true });
    const hoy = new Date().toISOString().slice(0, 10);
    const { error: ep } = await db.from("pagos").insert({
      escuela: s.escuela, alumno_id: alumnoId, concepto: `Inscripción · ${grupo.nombre}`.slice(0, 120),
      monto: s.monto, fecha_limite: hoy, pagado: hoy, metodo, referencia,
    });
    if (ep) throw new Error(ep.message);
    if (s.sesion) await db.from("inscripciones").upsert({ sesion: s.sesion, escuela: s.escuela }, { onConflict: "sesion", ignoreDuplicates: true });

    await db.from("solicitudes_inscripcion").update({
      estado: "pagada", alumno_id: alumnoId, pagado: new Date().toISOString(), correo_enviado: correoEnviado, error: null,
    }).eq("id", s.id);
    return { alumnoId, correoEnviado };
  } catch (e) {
    await db.from("solicitudes_inscripcion").update({ estado: "error", error: String((e as Error).message).slice(0, 500) }).eq("id", s.id);
    throw e;
  }
}
