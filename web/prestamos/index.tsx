// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { GestionIT } from "./GestionIT.js";
import { ListaEquipos } from "./ListaEquipos.js";

export const pantallas: Pantalla[] = [
  // Cualquier persona con la sesión iniciada: sin comprobación de rol.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: ListaEquipos },
  // Solo IT: la ruta de los préstamos vencidos responde 403 a quien no es de IT (HU-ACC-02).
  {
    id: "prestamos-gestion",
    titulo: "Gestión de IT",
    Componente: GestionIT,
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
