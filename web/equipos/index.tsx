// Pantallas del contexto «Equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";

export const pantallas: Pantalla[] = [
  // Solo IT: lo dice GET /api/prestamos/vencidos, que responde 403 a quien no es de IT.
  { id: "equipos-alta", titulo: "Alta de equipo", Componente: AltaEquipo, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
