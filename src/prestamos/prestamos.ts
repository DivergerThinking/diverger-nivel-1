// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];

/** El estado actual de un equipo reservado o prestado. Sin documento, el equipo está disponible. */
export interface DocumentoEstado {
  equipoId: string;
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  prestamoActivo: string;
}

/** Un documento por equipo (id = id del equipo), con su préstamo activo (ADR 0003). */
export const ESTADOS = "prestamos_estadosEquipo";

/** Todos los equipos del inventario con su estado; la persona y la devolución solo si está reservado o prestado. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const porEquipo = new Map(estados.map((estado) => [estado.equipoId, estado]));
  return equipos.map(({ id, nombre }): EquipoConEstado => {
    const actual = porEquipo.get(id);
    if (!actual) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: actual.estado, persona: actual.persona, devolucion: actual.devolucion };
  });
}
