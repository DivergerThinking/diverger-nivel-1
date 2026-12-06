// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { Mostrador } from "./Mostrador.js";

export const pantallas: Pantalla[] = [
  // Cualquiera con sesión iniciada con Google.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: Equipos },
  // Solo IT: la lista de préstamos vencidos solo responde a una Cuenta de IT.
  { id: "prestamos-mostrador", titulo: "Mostrador de IT", Componente: Mostrador, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
