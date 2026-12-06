// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];

const COLECCION_EQUIPOS = "equipos";
const COLECCION_NOMBRES = "nombresDeEquipo";

interface EquipoGuardado {
  nombre: string;
  nombreNormalizado: string;
}

/** Error de una regla del contexto, con el código HTTP y el mensaje del contrato. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** Sin espacios al principio ni al final y en minúsculas: con lo que se comparan dos nombres. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** Da de alta un equipo; el nombre normalizado se reserva en la misma transacción (ADR 0004). */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<EquipoCreado> {
  if (typeof nombre !== "string" || nombre.trim() === "") throw new ErrorDeEquipos(400, "Falta el nombre del equipo");
  const limpio = nombre.trim();
  const normalizado = normalizarNombre(limpio);
  const id = randomUUID();
  await almacen.transaccion(async (tx) => {
    if ((await tx.obtener(COLECCION_NOMBRES, normalizado)) !== undefined) {
      throw new ErrorDeEquipos(409, "Ya hay un equipo con ese nombre");
    }
    const equipo: EquipoGuardado = { nombre: limpio, nombreNormalizado: normalizado };
    tx.guardar(COLECCION_EQUIPOS, id, equipo);
    tx.guardar(COLECCION_NOMBRES, normalizado, { equipoId: id });
  });
  return { id, nombre: limpio, estado: "disponible" };
}
