// Lógica interna del contexto: los demás contextos no pueden importar este fichero (ADR 0002 y contexto.md).
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";

export interface Equipo {
  id: string;
  nombre: string;
}

/** Las colecciones del contexto, como las describe spec/contextos/equipos/contexto.md. */
const EQUIPOS = "equipos";
const NOMBRES = "equiposNombres";

/** El error de una regla del contexto, con el código y el mensaje que devuelve la API. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** El nombre sin espacios al principio ni al final y en minúsculas: dos nombres iguales en esto son el mismo equipo. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/**
 * Da de alta un equipo. El índice de nombres normalizados se escribe en la misma transacción que el equipo, así que
 * dos altas a la vez con el mismo nombre no pueden salir bien las dos (ADR 0002).
 */
export async function darDeAlta(almacen: Almacen, nombre: string): Promise<Equipo> {
  const limpio = nombre.trim();
  if (limpio === "") throw new ErrorDeEquipos(400, "Falta el nombre del equipo");
  const clave = normalizarNombre(nombre);
  const equipo: Equipo = { id: randomUUID(), nombre: limpio };
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, clave)) throw new ErrorDeEquipos(409, "Ya hay un equipo con ese nombre");
    tx.guardar(EQUIPOS, equipo.id, equipo);
    tx.guardar(NOMBRES, clave, { equipo: equipo.id });
  });
  return equipo;
}

/** Todos los equipos dados de alta, en cualquier orden. */
export function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  return almacen.listar<Equipo>(EQUIPOS);
}

/** El equipo con ese id, o undefined si no existe. */
export function obtenerEquipo(almacen: Almacen, id: string): Promise<Equipo | undefined> {
  return almacen.obtener<Equipo>(EQUIPOS, id);
}
