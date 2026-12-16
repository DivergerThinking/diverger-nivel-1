// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** El préstamo activo de un equipo, guardado en su situación. */
export interface PrestamoActivo {
  numero: number;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
}

/** La situación de un equipo (agregado, ADR 0002): su préstamo activo, si lo hay, y el número del último. */
export interface Situacion {
  equipoId: string;
  ultimoNumero: number;
  prestamoActivo: PrestamoActivo | null;
}

export const SITUACIONES = "prestamos_situaciones";

export const SIN_SESION = "Inicia sesión con Google.";

/** El equipo con su estado: disponible sin préstamo activo, sin `persona` ni `devolucion`; si no, los del préstamo. */
export function equipoConEstado(equipo: { id: string; nombre: string }, situacion: Situacion | undefined): Equipo {
  const activo = situacion?.prestamoActivo;
  if (!activo) return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  return { id: equipo.id, nombre: equipo.nombre, estado: activo.estado, persona: activo.persona, devolucion: activo.devolucion };
}

/**
 * Todos los equipos con su estado, ordenados por nombre. Los nombres vienen de `equipos` y el estado, de las
 * situaciones de este contexto; un equipo sin situación guardada está disponible (ADR 0005).
 */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, situaciones] = await Promise.all([listarEquipos(almacen), almacen.listar<Situacion>(SITUACIONES)]);
  const porEquipo = new Map(situaciones.map((s) => [s.equipoId, s]));
  return equipos
    .map((equipo) => equipoConEstado(equipo, porEquipo.get(equipo.id)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
