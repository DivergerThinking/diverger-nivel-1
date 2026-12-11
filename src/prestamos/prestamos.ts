// Lógica interna del contexto «Préstamos»: los demás contextos no pueden importar este fichero, solo index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarInventario } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
type Estado = Equipo["estado"];

/** La situación de un equipo: un documento por equipo, con el id del equipo. Sin documento, está disponible. */
export interface Situacion {
  id: string;
  estado: Estado;
  persona?: string;
  devolucion?: string;
}

/** Las situaciones de los equipos, escritas solo por este contexto. */
export const SITUACIONES = "prestamos_situaciones";

export const SIN_SESION = "Inicia sesión con Google.";

/** Un equipo con su situación: persona y devolución solo si está reservado o prestado. */
function conSituacion(id: string, nombre: string, situacion: Situacion | undefined): Equipo {
  if (!situacion || situacion.estado === "disponible") return { id, nombre, estado: "disponible" };
  const equipo: Equipo = { id, nombre, estado: situacion.estado };
  if (situacion.persona !== undefined) equipo.persona = situacion.persona;
  if (situacion.devolucion !== undefined) equipo.devolucion = situacion.devolucion;
  return equipo;
}

/** Todos los equipos del inventario, por nombre, con su estado y, si están reservados o prestados, persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, situaciones] = await Promise.all([
    listarInventario(almacen),
    almacen.listar<Situacion>(SITUACIONES),
  ]);
  const porEquipo = new Map(situaciones.map((s) => [s.id, s]));
  return equipos.map(({ id, nombre }) => conSituacion(id, nombre, porEquipo.get(id)));
}
