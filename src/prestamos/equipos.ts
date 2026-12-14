// Los equipos con su estado (ADR 0004): el inventario lo da el contexto de equipos y el estado sale del préstamo activo
// de cada uno, que guarda este contexto.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarInventario } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];

/** Un documento por equipo con préstamo activo, con el id del equipo (ADR 0002). */
export const PRESTAMOS_ACTIVOS = "prestamosActivos";

/** Una reserva o un préstamo en curso de un equipo. */
export interface PrestamoActivo {
  equipoId: string;
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  /** La entrada del historial de esta reserva o préstamo, para actualizarla al entregar o devolver el equipo. */
  historialId?: string;
}

/** Todos los equipos, ordenados por nombre: disponibles si no tienen préstamo activo; si lo tienen, con persona y devolución. */
export async function listarEquipos(almacen: Pick<Almacen, "listar">): Promise<EquipoConEstado[]> {
  const [inventario, activos] = await Promise.all([
    listarInventario(almacen),
    almacen.listar<PrestamoActivo>(PRESTAMOS_ACTIVOS),
  ]);
  const porEquipo = new Map(activos.map((activo) => [activo.equipoId, activo]));
  return inventario.map(({ id, nombre }): EquipoConEstado => {
    const activo = porEquipo.get(id);
    if (!activo) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: activo.estado, persona: activo.persona, devolucion: activo.devolucion };
  });
}
