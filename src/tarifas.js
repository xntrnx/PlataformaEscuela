import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import { ESCUELA, TARIFAS_POR_DEFECTO } from "./escuela";

// Precios públicos (tabla tarifas). Mientras cargan se usan los valores por defecto.
export function useTarifas() {
  const [t, setT] = useState(TARIFAS_POR_DEFECTO);
  useEffect(() => {
    let vivo = true;
    supabase?.rpc("tarifas_publicas", { esc: ESCUELA.codigo }).then(({ data }) => {
      if (vivo && data?.length) setT({ ...TARIFAS_POR_DEFECTO, ...Object.fromEntries(data.map((x) => [x.servicio, Number(x.monto)])) });
    }, () => {});
    return () => { vivo = false; };
  }, []);
  return t;
}

export const peso = (n) => `$${Number(n || 0).toLocaleString("es-MX")} MXN`;
