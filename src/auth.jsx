import { createContext, useContext, useEffect, useState } from "react";
import { supabase, q } from "./supabase";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [sesion, setSesion] = useState(undefined); // undefined = cargando
  const [perfil, setPerfil] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSesion(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (!sesion) { setPerfil(null); return; }
    // "*" para que funcione aunque todavía no se haya corrido schema_v3_aviso.sql
    q(supabase.from("perfiles").select("*").eq("id", sesion.user.id).maybeSingle())
      .then((p) => {
        if (!p || !p.activo) { setError("Tu usuario no está activo. Habla con la escuela."); setPerfil(false); }
        else { setError(""); setPerfil(p); }
      })
      .catch((e) => { setError(e.message); setPerfil(false); });
  }, [sesion, vuelta]);

  const salir = () => supabase.auth.signOut();
  const recargar = () => setVuelta((n) => n + 1);
  return <Ctx.Provider value={{ sesion, perfil, error, salir, recargar }}>{children}</Ctx.Provider>;
}
