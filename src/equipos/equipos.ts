// Inventario de equipos: el alta con nombre único (ADR 0003) y la lectura que usa el contexto de préstamos (ADR 0004).
import { randomUUID } from "node:crypto";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo del inventario, como lo guarda este contexto. */
export interface Equipo {
  id: string;
  nombre: string;
}

export const EQUIPOS = "equipos";
/** Un documento por nombre normalizado: garantiza que no hay dos equipos con el mismo nombre (ADR 0003). */
export const NOMBRES_EQUIPO = "nombresEquipo";

export const FALTA_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";

/** Un error del alta con el código HTTP y el mensaje que responde la API. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** Dos nombres son el mismo si solo cambian en mayúsculas o en espacios al principio o al final. */
export function nombreNormalizado(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** El id del documento de nombresEquipo: sin «/», que la base no admite en un id. */
function idDeNombre(nombre: string): string {
  return `n-${encodeURIComponent(nombreNormalizado(nombre))}`;
}

/** Da de alta un equipo disponible con el nombre sin los espacios de los extremos. */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<EquipoCreado> {
  if (typeof nombre !== "string" || nombre.trim() === "") throw new ErrorDeEquipos(400, FALTA_NOMBRE);
  const equipo: Equipo = { id: randomUUID(), nombre: nombre.trim() };
  const clave = idDeNombre(equipo.nombre);
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES_EQUIPO, clave)) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    tx.guardar(NOMBRES_EQUIPO, clave, { equipoId: equipo.id });
    tx.guardar(EQUIPOS, equipo.id, equipo);
  });
  return { ...equipo, estado: "disponible" };
}

/** Todos los equipos dados de alta, ordenados por nombre. */
export async function listarEquipos(almacen: Pick<Almacen, "listar">): Promise<Equipo[]> {
  const equipos = await almacen.listar<Equipo>(EQUIPOS);
  return equipos
    .map(({ id, nombre }) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. Admite una transacción para leerlo dentro de ella. */
export async function obtenerEquipo(lectura: Lectura, id: string): Promise<Equipo | undefined> {
  const equipo = await lectura.obtener<Equipo>(EQUIPOS, id);
  return equipo ? { id: equipo.id, nombre: equipo.nombre } : undefined;
}
