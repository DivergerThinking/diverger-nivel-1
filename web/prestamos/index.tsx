// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { Mostrador } from "./Mostrador.js";

export const pantallas: Pantalla[] = [
  // Cualquier persona con la sesión iniciada.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: Equipos },
  // Solo IT: lo dice GET /api/prestamos/vencidos (prestamos.listarVencidos), que responde 403 a quien no es de IT.
  { id: "prestamos-mostrador", titulo: "Mostrador de IT", Componente: Mostrador, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
