import { createClient } from "@supabase/supabase-js";

// Valores públicos del proyecto de English with Beatriz. La clave "publishable" está hecha para ir
// en el navegador: lo que protege los datos son las reglas de acceso (RLS) de la base.
// Si defines VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY en el .env o en los secretos del repo, esos ganan.
const url = import.meta.env.VITE_SUPABASE_URL || "https://dotbjwmucsozsoctvzpu.supabase.co";
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || "sb_publishable_HrR7ISSGqWj_9wN14JgZow_-M_YDn4R";

export const configurado = Boolean(url && key);
export const supabase = configurado ? createClient(url, key) : null;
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
