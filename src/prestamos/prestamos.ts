// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero, solo su index.ts.
import { listarEquipos as listarEquiposDelInventario } from "../equipos/index.js";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type EstadoDelEquipo = Equipo["estado"];

/**
 * El Estado del equipo guardado (spec/contextos/prestamos/contexto.md): uno por equipo, con id el del equipo. Un equipo
 * sin estado guardado está disponible.
 */
export interface DocumentoEstadoEquipo {
  equipoId: string;
  estado: EstadoDelEquipo;
  persona?: string;
  devolucion?: string;
  prestamoId?: string;
}

/** Colecciones del contexto (spec/contextos/prestamos/contexto.md). */
export const ESTADOS = "estadosEquipo";

export const SIN_SESION = "Inicia sesión con Google.";

/** El equipo como lo responde la API: con persona y devolución solo si está reservado o prestado. */
function equipoConEstado(id: string, nombre: string, guardado: DocumentoEstadoEquipo | undefined): Equipo {
  if (!guardado || guardado.estado === "disponible") return { id, nombre, estado: "disponible" };
  const equipo: Equipo = { id, nombre, estado: guardado.estado };
  if (guardado.persona !== undefined) equipo.persona = guardado.persona;
  if (guardado.devolucion !== undefined) equipo.devolucion = guardado.devolucion;
  return equipo;
}

/** Todos los equipos del inventario con su estado, ordenados por nombre. */
export async function listarEquiposConEstado(almacen: Pick<Almacen, "listar">): Promise<Equipo[]> {
  const [equipos, estados] = await Promise.all([
    listarEquiposDelInventario(almacen),
    almacen.listar<DocumentoEstadoEquipo>(ESTADOS),
  ]);
  const porEquipo = new Map(estados.map((e) => [e.equipoId, e]));
  return equipos
    .map(({ id, nombre }) => equipoConEstado(id, nombre, porEquipo.get(id)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
