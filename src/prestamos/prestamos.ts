// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero, solo index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** Colecciones del contexto, con su id delante (spec/contextos/prestamos/contexto.md). */
export const ESTADOS = "prestamos_estadosDeEquipo";
export const PRESTAMOS = "prestamos_prestamos";

export const SIN_SESION = "Inicia sesión con Google.";

/** El estado de un equipo como se guarda: uno por equipo, con el id del equipo como id del documento. */
export interface EstadoDeEquipo {
  estado: Equipo["estado"];
  persona?: string;
  devolucion?: string;
  prestamoId?: string;
}

/**
 * Los equipos del inventario con su estado. Un equipo sin estado guardado está disponible; si está reservado o prestado,
 * lleva la persona y la fecha de devolución.
 */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const equipos = await listarEquipos(almacen);
  const estados = await Promise.all(equipos.map((e) => almacen.obtener<EstadoDeEquipo>(ESTADOS, e.id)));
  return equipos.map(({ id, nombre }, i) => {
    const estado = estados[i];
    if (!estado || estado.estado === "disponible") return { id, nombre, estado: "disponible" };
    return {
      id,
      nombre,
      estado: estado.estado,
      ...(estado.persona !== undefined ? { persona: estado.persona } : {}),
      ...(estado.devolucion !== undefined ? { devolucion: estado.devolucion } : {}),
    };
  });
}
