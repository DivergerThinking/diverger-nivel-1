// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarDatosDeEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** El préstamo activo de un equipo: uno como mucho por equipo, con el id del equipo (ADR 0001). */
export interface PrestamoActivo {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
}

// Colecciones del contexto, con su id delante (lib/datos.ts).
export const PRESTAMOS_ACTIVOS = "prestamos_prestamosActivos";

export const SIN_SESION = "Inicia sesión con Google.";

/**
 * Los equipos dados de alta con su estado: disponible si no tienen préstamo activo y, si lo tienen, el estado del
 * préstamo con su persona y su devolución.
 */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, activos] = await Promise.all([listarDatosDeEquipos(almacen), almacen.listar<PrestamoActivo>(PRESTAMOS_ACTIVOS)]);
  const activoDe = new Map(activos.map((a) => [a.equipoId, a]));
  return equipos.map(({ id, nombre }): Equipo => {
    const activo = activoDe.get(id);
    if (!activo) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: activo.estado, persona: activo.persona, devolucion: activo.devolucion };
  });
}
