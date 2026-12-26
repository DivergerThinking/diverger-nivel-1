// Pantallas del contexto «equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { AltaEquipos } from "./AltaEquipos.js";

export const pantallas: Pantalla[] = [
  // Solo IT: lo dice prestamos.listarVencidos, que responde 403 a quien no está en CORREOS_IT.
  { id: "equipos-alta", titulo: "Alta de equipos", Componente: AltaEquipos, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
