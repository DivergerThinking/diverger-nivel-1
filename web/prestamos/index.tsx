// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import type { Pantalla } from "../pantallas.js";
import { Equipos } from "./Equipos.js";

export const pantallas: Pantalla[] = [
  // La ve cualquiera con sesión iniciada con Google.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: Equipos },
];
