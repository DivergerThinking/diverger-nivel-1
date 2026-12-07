// Alta de un equipo: se guarda con un id nuevo y en estado «disponible». Solo la usa la ruta de index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** La colección de este contexto en el almacén: «equipos» con el id del contexto delante. */
export const COLECCION_EQUIPOS = "equipos_equipos";
/** Un documento por nombre normalizado (ADR 0002): reserva el nombre para un solo equipo. */
export const COLECCION_NOMBRES = "equipos_nombres";

/** El nombre sin espacios al principio y al final, en minúsculas: dos nombres iguales así son el mismo equipo. */
export function nombreNormalizado(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/**
 * Da de alta el equipo y reserva su nombre en la misma transacción, así que dos altas a la vez con el mismo
 * nombre no pasan las dos. Devuelve undefined si ya hay un equipo con ese nombre normalizado.
 */
export async function darDeAlta(almacen: Almacen, nombre: string): Promise<Equipo | undefined> {
  // El id del documento de nombre no puede llevar «/»: se codifica, así sigue siendo único por nombre normalizado.
  const claveNombre = encodeURIComponent(nombreNormalizado(nombre));
  const equipo: Equipo = { id: randomUUID(), nombre, estado: "disponible" };
  return almacen.transaccion(async (tx) => {
    if (await tx.obtener(COLECCION_NOMBRES, claveNombre)) return undefined;
    tx.guardar(COLECCION_NOMBRES, claveNombre, { id: equipo.id });
    tx.guardar(COLECCION_EQUIPOS, equipo.id, equipo);
    return equipo;
  });
}
