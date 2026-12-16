// Pantallas del contexto «equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";

export const pantallas: Pantalla[] = [
  // Solo IT: lo dice prestamos.listarVencidos, que responde 403 a quien no es de IT.
  { id: "equipos-alta", titulo: "Dar de alta un equipo", Componente: AltaEquipo, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
