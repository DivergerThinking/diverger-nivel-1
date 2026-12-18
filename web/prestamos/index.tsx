// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { Historial } from "./Historial.js";
import { Mostrador } from "./Mostrador.js";
import { Vencidos } from "./Vencidos.js";

export const pantallas: Pantalla[] = [
  // Cualquier persona con la sesión iniciada.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: Equipos },
  // Solo IT: lo dice prestamos.listarVencidos, que responde 403 a quien no es de IT.
  { id: "prestamos-mostrador", titulo: "Mostrador de IT", Componente: Mostrador, visible: siPuedeLlamar("/api/prestamos/vencidos") },
  // Solo IT: lo dice prestamos.listarVencidos, que responde 403 a quien no es de IT.
  { id: "prestamos-vencidos", titulo: "Préstamos vencidos", Componente: Vencidos, visible: siPuedeLlamar("/api/prestamos/vencidos") },
  // Solo IT: lo dice prestamos.listarVencidos, que responde 403 a quien no es de IT.
  { id: "prestamos-historial", titulo: "Historial de un equipo", Componente: Historial, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
