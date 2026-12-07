// Alta de un equipo: se guarda con un id nuevo y en estado «disponible». Solo la usa la ruta de index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** La colección de este contexto en el almacén: «equipos» con el id del contexto delante. */
export const COLECCION_EQUIPOS = "equipos_equipos";

export async function darDeAlta(almacen: Almacen, nombre: string): Promise<Equipo> {
  const equipo: Equipo = { id: randomUUID(), nombre, estado: "disponible" };
  await almacen.guardar(COLECCION_EQUIPOS, equipo.id, equipo);
  return equipo;
}
