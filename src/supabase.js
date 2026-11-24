import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const configurado = Boolean(url && key);
export const supabase = configurado ? createClient(url, key) : null;
export const ESCUELA_NOMBRE = import.meta.env.VITE_ESCUELA_NOMBRE || "Plataforma escolar";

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
