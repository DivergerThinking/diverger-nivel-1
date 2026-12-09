// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];

/**
 * Colecciones del contexto (ADR 0001): el estado de cada equipo, con su id como clave, y los préstamos del historial.
 * Sin documento de estado, un equipo está disponible.
 */
export const ESTADOS = "prestamos_estados";
export const PRESTAMOS = "prestamos";

/** El estado de un equipo reservado o prestado: a quién, hasta cuándo y el préstamo activo. */
export interface EstadoEquipo {
  idEquipo: string;
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  idPrestamo: string;
}

/** Todos los equipos con su estado; los reservados o prestados, también con la persona y la fecha de devolución. */
export async function equiposConEstado(almacen: Pick<Almacen, "listar">): Promise<EquipoConEstado[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<EstadoEquipo>(ESTADOS)]);
  const porEquipo = new Map(estados.map((e) => [e.idEquipo, e]));
  return equipos.map(({ id, nombre }): EquipoConEstado => {
    const estado = porEquipo.get(id);
    if (!estado) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: estado.estado, persona: estado.persona, devolucion: estado.devolucion };
  });
}
