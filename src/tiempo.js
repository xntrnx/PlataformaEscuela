import { useEffect, useState } from "react";

const p2 = (n) => String(n).padStart(2, "0");

// Reloj que se actualiza solo: sirve para las cuentas regresivas de clases y fechas límite
export function useAhora(ms = 30000) {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return ahora;
}

// Fecha y hora locales <-> ISO (lo que guarda la base)
export const aFecha = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
};
export const aHora = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${p2(d.getHours())}:${p2(d.getMinutes())}`;
};
export const unir = (f, h) => (f ? new Date(`${f}T${h || "00:00"}`).toISOString() : null);

export const diaHora = (iso) =>
  new Date(iso).toLocaleString("es-MX", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
export const soloHora = (iso) => new Date(iso).toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
export const diaCorto = (d) => d.toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });

// "en 3 h 20 min", "en 2 días", "hace 5 min"
export function falta(iso, ahora = new Date()) {
  const ms = new Date(iso) - ahora;
  const min = Math.round(Math.abs(ms) / 60000);
  let txt;
  if (min < 1) return "ahora";
  if (min < 60) txt = `${min} min`;
  else if (min < 48 * 60) {
    const h = Math.floor(min / 60), m = min % 60;
    txt = m && h < 6 ? `${h} h ${m} min` : `${h} h`;
  } else txt = `${Math.round(min / 1440)} días`;
  return ms < 0 ? `hace ${txt}` : `en ${txt}`;
}

// Semanas de lunes a domingo, en hora local
export const inicioSemana = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
};
export const sumarDias = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

// Estado del plazo de entrega de una tarea
export function estadoPlazo(t, ahora = new Date()) {
  if (t.abre && new Date(t.abre) > ahora) return { k: "aun_no", texto: `Abre ${diaHora(t.abre)}`, tono: "gris", acepta: false };
  if (!t.fecha_limite) return { k: "libre", texto: "Sin fecha límite", tono: "gris", acepta: true };
  const lim = new Date(t.fecha_limite);
  if (lim >= ahora) {
    const urgente = lim - ahora < 24 * 36e5;
    return { k: urgente ? "urgente" : "abierta", texto: `Cierra ${falta(t.fecha_limite, ahora)}`, tono: urgente ? "rojo" : "verde", acepta: true };
  }
  return t.permitir_tarde === false
    ? { k: "cerrada", texto: "Cerrada", tono: "rojo", acepta: false }
    : { k: "tarde", texto: "Vencida · se acepta con retraso", tono: "ambar", acepta: true };
}

export const entregaTarde = (t, e) => Boolean(t.fecha_limite && e?.enviado && new Date(e.enviado) > new Date(t.fecha_limite));

// Estado de una clase en línea para el alumno: el enlace se destaca 15 minutos antes
export function estadoClase(c, ahora = new Date()) {
  if (c.estado === "cancelada") return "cancelada";
  const ini = new Date(c.inicia);
  const fin = new Date(ini.getTime() + c.duracion_min * 60000);
  if (ahora >= fin) return "terminada";
  if (ahora >= ini) return "en_curso";
  if (ini - ahora <= 15 * 60000) return "por_empezar";
  return "programada";
}

// Enlaces de clase: solo https
export const enlaceHttps = (u) => {
  const t = (u || "").trim();
  if (!t) return "";
  return /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : "https://" + t;
};
export const enlaceValido = (u) => /^https:\/\/[^\s]+$/.test(u) && u.length <= 500;
