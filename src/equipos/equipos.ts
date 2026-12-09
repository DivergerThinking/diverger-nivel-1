// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";

export interface Equipo {
  id: string;
  nombre: string;
  nombreNormalizado: string;
}

const EQUIPOS = "equipos";
const NOMBRES = "nombresEquipo";

export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** El nombre sin espacios sobrantes y sin distinguir mayúsculas. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Da de alta un equipo; el nombre y su normalizado se guardan en una sola transacción. */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<Equipo> {
  if (typeof nombre !== "string" || nombre.trim() === "") throw new ErrorDeEquipos(400, "Falta el nombre del equipo");
  const nombreNormalizado = normalizarNombre(nombre);
  return almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, nombreNormalizado)) throw new ErrorDeEquipos(409, "Ya hay un equipo con ese nombre");
    const equipo: Equipo = { id: randomUUID(), nombre: nombre.trim(), nombreNormalizado };
    tx.guardar(EQUIPOS, equipo.id, equipo);
    tx.guardar(NOMBRES, nombreNormalizado, { equipo: equipo.id });
    return equipo;
  });
}

export function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  return almacen.listar<Equipo>(EQUIPOS);
}

export function obtenerEquipo(almacen: Almacen, id: string): Promise<Equipo | undefined> {
  return almacen.obtener<Equipo>(EQUIPOS, id);
}
