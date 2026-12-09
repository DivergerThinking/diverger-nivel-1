// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { siPuedeLlamar, type Pantalla, type Sesion } from "../pantallas.js";
import { GestionIT } from "./GestionIT.js";
import { HistorialEquipo } from "./HistorialEquipo.js";
import { ListaEquipos } from "./ListaEquipos.js";
import { Vencidos } from "./Vencidos.js";

// La pantalla de equipos enseña también el formulario para pedir uno (HU-SOL-01). La de IT no lo tiene.
function PantallaEquipos({ sesion }: { sesion: Sesion }) {
  return <ListaEquipos sesion={sesion} conPedir />;
}

export const pantallas: Pantalla[] = [
  // Cualquier persona con la sesión iniciada: sin comprobación de rol.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: PantallaEquipos },
  // Solo IT: la ruta de los préstamos vencidos responde 403 a quien no es de IT (HU-ACC-02).
  {
    id: "prestamos-gestion",
    titulo: "Gestión de IT",
    Componente: GestionIT,
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
  // Solo IT: la ruta de los préstamos vencidos responde 403 a quien no es de IT (HU-ACC-02).
  {
    id: "prestamos-vencidos",
    titulo: "Vencidos",
    Componente: Vencidos,
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
  // Solo IT: el historial de un equipo responde 403 a quien no es de IT (HU-ACC-02, HU-SEG-02).
  {
    id: "prestamos-historial",
    titulo: "Historial",
    Componente: HistorialEquipo,
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
