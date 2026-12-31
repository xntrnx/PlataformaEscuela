import { Navigate, useParams } from "react-router-dom";
import Prospectos from "./Prospectos";
import Pagos from "./Pagos";
import Inscripciones from "./Inscripciones";
import Usuarios from "./Usuarios";
import Cursos from "./Cursos";
import Grupos from "./Grupos";
import Cupos from "./Cupos";

const SECCIONES = {
  prospectos: ["Prospectos", "Quién hizo el test de nivel, quién escribió por WhatsApp y quién se inscribió.", Prospectos],
  inscripciones: ["Inscripciones", "Alumnos que pagaron en línea o que inscribiste a mano, y su acceso a la plataforma.", Inscripciones],
  cupos: ["Cupos y espera", "Cuántos alumnos hay inscritos y cuántos en espera, por curso y por grupo.", Cupos],
  pagos: ["Pagos", "Cargos, cobros y adeudos de los alumnos.", Pagos],
  usuarios: ["Usuarios", "Alumnos, profesores y personal con acceso a la plataforma.", Usuarios],
  cursos: ["Cursos", "Cursos y certificaciones que ofrece la escuela.", Cursos],
  grupos: ["Grupos", "Grupos y alumnos 1 a 1: su profesor, horario y alumnos.", Grupos],
};

export default function AdminHome() {
  const { seccion } = useParams();
  const s = SECCIONES[seccion];
  if (!s) return <Navigate to="/admin/prospectos" replace />;
  const [titulo, sub, Componente] = s;
  return (
    <>
      <header className="encabezado">
        <p className="eyebrow">Administración</p>
        <h1>{titulo}</h1>
        <p className="soft">{sub}</p>
      </header>
      <Componente />
    </>
  );
}
