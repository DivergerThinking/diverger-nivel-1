// Lógica interna del contexto «prestamos»: los demás contextos usan solo lo que exporta index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarInventario } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type EstadoEquipo = Equipo["estado"];

/** Colecciones del contexto, con su id delante (lib/datos.ts). Un documento por equipo, con su id (contexto.md). */
export const ESTADOS = "prestamos_estadosEquipo";

/** El estado actual de un equipo; sin documento, el equipo está disponible. */
export interface DocumentoEstado {
  id: string;
  estado: EstadoEquipo;
  persona?: string;
  devolucion?: string;
}

/**
 * Todos los equipos del inventario con su estado. Si están reservados o prestados llevan la persona y la fecha de
 * devolución; si están disponibles, ninguna de las dos.
 */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, estados] = await Promise.all([listarInventario(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const porId = new Map(estados.map((e) => [e.id, e]));
  return equipos.map(({ id, nombre }) => {
    const actual = porId.get(id);
    if (!actual || actual.estado === "disponible") return { id, nombre, estado: "disponible" as const };
    return {
      id,
      nombre,
      estado: actual.estado,
      ...(actual.persona !== undefined ? { persona: actual.persona } : {}),
      ...(actual.devolucion !== undefined ? { devolucion: actual.devolucion } : {}),
    };
  });
}
