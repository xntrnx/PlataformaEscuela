import { useCallback, useEffect, useState } from "react";

// Carga datos con estados de carga y error; reload() vuelve a pedirlos
export function useLoad(fn, deps = []) {
  const [st, setSt] = useState({ data: null, error: "", loading: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => {
    setSt((s) => ({ ...s, loading: true }));
    fn().then((data) => setSt({ data, error: "", loading: false }))
        .catch((e) => setSt({ data: null, error: e.message, loading: false }));
  }, deps);
  useEffect(() => { run(); }, [run]);
  return { ...st, reload: run };
}

export function Progress({ value, label }) {
  const v = Math.max(0, Math.min(100, Math.round(value || 0)));
  return (
    <div className="progress" role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="progress-track"><div className="progress-fill" style={{ width: v + "%" }} /></div>
      <span className="progress-num">{v}%</span>
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([k, t]) => (
        <button key={k} role="tab" aria-selected={active === k} className={active === k ? "tab on" : "tab"} onClick={() => onChange(k)}>{t}</button>
      ))}
    </div>
  );
}

export const Cargando = () => <p className="soft">Cargando…</p>;
export const Fallo = ({ msg }) => (msg ? <p className="error" role="alert">{msg}</p> : null);
export const Vacio = ({ children }) => <p className="empty">{children}</p>;

export const fecha = (d) => (d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "—");
export const fechaHora = (d) => (d ? new Date(d).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
export const dinero = (n) => Number(n || 0).toLocaleString("es-MX", { style: "currency", currency: "MXN" });
export const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

export function Badge({ tono = "gris", children }) {
  return <span className={"badge " + tono}>{children}</span>;
}

// Botón que se desactiva mientras su acción corre y muestra el error si falla
export function Accion({ onClick, children, className = "btn", ...rest }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <>
      <button {...rest} className={className} disabled={busy || rest.disabled}
        onClick={async (e) => { setBusy(true); setErr(""); try { await onClick(e); } catch (x) { setErr(x.message); } finally { setBusy(false); } }}>
        {busy ? "…" : children}
      </button>
      {err && <span className="error inline">{err}</span>}
    </>
  );
}

// PostgREST devuelve objeto (relación 1 a 1) o arreglo según la relación; esto da siempre el primero
export const uno = (x) => (Array.isArray(x) ? x[0] : x) || null;
