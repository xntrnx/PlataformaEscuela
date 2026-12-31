// Lógica compartida: completar una contratación ya pagada.
// Crea (o reutiliza) la cuenta del alumno, lo inscribe (grupo o plan 1 a 1), registra el pago,
// marca al prospecto como inscrito y le manda el correo para crear su contraseña.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { invitarPorCorreo } from "./acceso.ts";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
export const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const sitio = () => (Deno.env.get("SITE_URL") || "https://englishwithbeatriz.com").replace(/\/$/, "");
export const CURSO_PARTICULAR = "Clases particulares 1 a 1";

type Solicitud = {
  id: string; escuela: string; tipo: string; grupo_id: string | null; clases: number | null; diagnostico: unknown;
  nombre: string; email: string; telefono: string | null; sesion: string | null; monto: number; estado: string;
};

// Crea la cuenta. Si el correo no se puede enviar (por ejemplo, sin SMTP propio), la crea sin correo:
// la administración genera una contraseña temporal y la manda por WhatsApp desde el panel.
async function crearCuenta(db: SupabaseClient, email: string, nombre: string) {
  const inv = await db.auth.admin.inviteUserByEmail(email, { redirectTo: sitio() + "/", data: { nombre } });
  if (!inv.error && inv.data?.user) return { id: inv.data.user.id, correoEnviado: true };
  const nuevo = await db.auth.admin.createUser({ email, email_confirm: true, user_metadata: { nombre } });
  if (nuevo.error || !nuevo.data?.user) throw new Error("No se pudo crear la cuenta: " + (nuevo.error?.message ?? inv.error?.message ?? ""));
  return { id: nuevo.data.user.id, correoEnviado: false };
}

async function inscribirParticular(db: SupabaseClient, s: Solicitud, alumnoId: string) {
  const { data: plan } = await db.from("planes_particulares").select("id, clases_contratadas, grupo_id")
    .eq("escuela", s.escuela).eq("alumno_id", alumnoId).maybeSingle();
  if (plan) {
    await db.from("planes_particulares").update({ clases_contratadas: plan.clases_contratadas + (s.clases ?? 0), actualizado: new Date().toISOString() }).eq("id", plan.id);
    await db.from("grupos").update({ activo: true }).eq("id", plan.grupo_id);
    return;
  }
  let { data: curso } = await db.from("cursos").select("id").eq("escuela", s.escuela).eq("nombre", CURSO_PARTICULAR).maybeSingle();
  if (!curso) {
    const r = await db.from("cursos").insert({ escuela: s.escuela, nombre: CURSO_PARTICULAR, descripcion: "Plan personalizado diseñado a partir del diagnóstico del alumno" }).select("id").single();
    if (r.error) throw new Error(r.error.message);
    curso = r.data;
  }
  const g = await db.from("grupos").insert({ escuela: s.escuela, curso_id: curso!.id, nombre: `1 a 1 · ${s.nombre}`.slice(0, 80), tipo: "particular", precio: null, activo: true }).select("id").single();
  if (g.error) throw new Error(g.error.message);
  await db.from("grupo_alumnos").insert({ grupo_id: g.data.id, alumno_id: alumnoId });
  const p = await db.from("planes_particulares").insert({ escuela: s.escuela, alumno_id: alumnoId, grupo_id: g.data.id, clases_contratadas: s.clases ?? 0, diagnostico: s.diagnostico ?? null });
  if (p.error) throw new Error(p.error.message);
}

// Alta de un alumno 1 a 1 SIN pago: el precio y las clases se acuerdan después con la escuela.
// La dispara un visitante sin sesión, así que nunca toca una cuenta que ya exista: eso lo revisa la administración.
export async function altaSinPago(db: SupabaseClient, s: Solicitud) {
  const anotar = (cambios: Record<string, unknown>) => db.from("solicitudes_inscripcion").update(cambios).eq("id", s.id);
  try {
    const { data: existente, error } = await db.rpc("usuario_por_correo", { correo: s.email });
    if (error) throw new Error(error.message);
    if (existente) {
      await anotar({ error: "Ese correo ya tenía cuenta. Si es de un alumno, crea su grupo en Grupos > Alumno 1 a 1." });
      return;
    }
    const cuenta = await invitarPorCorreo(db, s.email, s.nombre);
    const p = await db.from("perfiles").insert({ id: cuenta.id, escuela: s.escuela, rol: "alumno", nombre: s.nombre });
    if (p.error) throw new Error(p.error.message);
    await inscribirParticular(db, { ...s, clases: 0 }, cuenta.id);
    await anotar({ alumno_id: cuenta.id, correo_enviado: cuenta.correoEnviado });
  } catch (e) {
    // El registro queda guardado para que la administración lo atienda a mano
    await anotar({ error: String((e as Error).message).slice(0, 500) });
  }
}

export async function completarInscripcion(db: SupabaseClient, solicitudId: string, metodo: string, referencia: string | null) {
  // Candado: solo una ejecución pasa a "procesando" (los webhooks pueden repetirse)
  const { data: tomadas, error: e0 } = await db.from("solicitudes_inscripcion")
    .update({ estado: "procesando", metodo })
    .eq("id", solicitudId).in("estado", ["pendiente", "esperando_pago", "error"])
    .select("id, escuela, tipo, grupo_id, clases, diagnostico, nombre, email, telefono, sesion, monto, estado");
  if (e0) throw new Error(e0.message);
  if (!tomadas?.length) return { yaProcesada: true };
  const s = tomadas[0] as Solicitud;

  try {
    let grupoNombre = "";
    if (s.tipo === "grupal") {
      const { data: grupo } = await db.from("grupos").select("nombre, escuela").eq("id", s.grupo_id).single();
      if (!grupo || grupo.escuela !== s.escuela) throw new Error("Grupo no encontrado");
      grupoNombre = grupo.nombre;
    }

    let alumnoId = (await db.rpc("usuario_por_correo", { correo: s.email })).data as string | null;
    let correoEnviado = false;
    if (!alumnoId) ({ id: alumnoId, correoEnviado } = await crearCuenta(db, s.email, s.nombre));

    const { data: perfil } = await db.from("perfiles").select("id, escuela").eq("id", alumnoId).maybeSingle();
    if (!perfil) {
      const { error } = await db.from("perfiles").insert({ id: alumnoId, escuela: s.escuela, rol: "alumno", nombre: s.nombre });
      if (error) throw new Error(error.message);
    } else if (perfil.escuela !== s.escuela) {
      throw new Error("Ese correo ya pertenece a otra escuela");
    } else {
      await db.from("perfiles").update({ activo: true }).eq("id", alumnoId);
    }

    if (s.tipo === "grupal") {
      await db.from("grupo_alumnos").upsert({ grupo_id: s.grupo_id, alumno_id: alumnoId }, { onConflict: "grupo_id,alumno_id", ignoreDuplicates: true });
    } else {
      await inscribirParticular(db, s, alumnoId!);
    }

    const hoy = new Date().toISOString().slice(0, 10);
    const concepto = s.tipo === "grupal" ? `Mensualidad · ${grupoNombre}` : `Clases particulares 1 a 1 · ${s.clases} clase(s)`;
    const { error: ep } = await db.from("pagos").insert({
      escuela: s.escuela, alumno_id: alumnoId, concepto: concepto.slice(0, 120), monto: s.monto, fecha_limite: hoy, pagado: hoy, metodo, referencia,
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
