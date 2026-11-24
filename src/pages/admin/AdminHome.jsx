import { useState } from "react";
import { Link } from "react-router-dom";
import { Tabs } from "../../ui";
import Prospectos from "./Prospectos";
import Pagos from "./Pagos";
import Usuarios from "./Usuarios";
import Cursos from "./Cursos";
import Grupos from "./Grupos";

const TABS = [["prospectos", "Prospectos"], ["pagos", "Pagos"], ["usuarios", "Usuarios"], ["cursos", "Cursos"], ["grupos", "Grupos"]];

export default function AdminHome() {
  const inicial = (() => { try { return sessionStorage.getItem("admin_tab") || "prospectos"; } catch { return "prospectos"; } })();
  const [tab, setTab] = useState(inicial);
  const cambiar = (t) => { setTab(t); try { sessionStorage.setItem("admin_tab", t); } catch { /* sin almacenamiento */ } };
  return (
    <>
      <div className="fila-titulo"><h1>Administración</h1><Link to="/profesor" className="btn ghost sm">Ver grupos como profesor</Link></div>
      <Tabs tabs={TABS} active={tab} onChange={cambiar} />
      {tab === "prospectos" && <Prospectos />}
      {tab === "pagos" && <Pagos />}
      {tab === "usuarios" && <Usuarios />}
      {tab === "cursos" && <Cursos />}
      {tab === "grupos" && <Grupos />}
    </>
  );
}
