// El historial de un equipo (HU-EQU-03, solo IT): sus reservas y préstamos, del más reciente al más antiguo, con la
// persona, la fecha de devolución y el estado de cada uno.
import type { Almacen } from "../../lib/datos.js";
import { obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";
import { ErrorDePrestamos, HISTORIAL, NO_EXISTE, type EntradaDeHistorial } from "./solicitudes.js";

export type EntradaHistorial = components["schemas"]["EntradaHistorial"];

/**
 * Las entradas del historial del equipo, de la más reciente a la más antigua por la fecha en que se crearon. Si dos
 * tienen la misma fecha, la que sigue activa (reservada o prestada) va primero: un equipo solo tiene una a la vez y es
 * la última. El equipo tiene que existir.
 */
export async function listarHistorial(almacen: Pick<Almacen, "obtener" | "listar">, equipoId: string): Promise<EntradaHistorial[]> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const entradas = (await almacen.listar<EntradaDeHistorial>(HISTORIAL)).filter((entrada) => entrada.equipoId === equipoId);
  const activa = (entrada: EntradaDeHistorial) => (entrada.estado === "devuelto" ? 0 : 1);
  return entradas
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || activa(b) - activa(a))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}
