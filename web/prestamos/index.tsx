// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { Equipos } from "./Equipos.js";
import { GestionPrestamos } from "./GestionPrestamos.js";
import { HistorialEquipo } from "./HistorialEquipo.js";
import { PrestamosVencidos } from "./PrestamosVencidos.js";

export const pantallas: Pantalla[] = [
  // La ve cualquiera con sesión iniciada con Google.
  { id: "prestamos-equipos", titulo: "Equipos", Componente: Equipos },
  // Solo IT: la ve quien puede leer los préstamos vencidos, que responde 403 a quien no es de IT.
  { id: "prestamos-gestion", titulo: "Gestión de préstamos", Componente: GestionPrestamos, visible: siPuedeLlamar("/api/prestamos/vencidos") },
  { id: "prestamos-vencidos", titulo: "Préstamos vencidos", Componente: PrestamosVencidos, visible: siPuedeLlamar("/api/prestamos/vencidos") },
  { id: "prestamos-historial", titulo: "Historial de un equipo", Componente: HistorialEquipo, visible: siPuedeLlamar("/api/prestamos/vencidos") },
];
