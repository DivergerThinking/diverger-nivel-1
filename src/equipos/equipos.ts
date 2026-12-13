// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo del inventario, como lo leen los demás contextos. */
export interface Equipo {
  id: string;
  nombre: string;
}

interface DocumentoEquipo extends Equipo {
  nombreNormalizado: string;
}

interface DocumentoNombre {
  equipoId: string;
}

export const EQUIPOS = "equipos";
/** Un documento por nombre normalizado: su id hace de clave única (ADR 0002). */
export const NOMBRES = "equipos_nombres";

/** Un error de una operación del contexto, con el código y el mensaje exacto de la API fijada. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** Dos nombres son el mismo si solo cambian las mayúsculas o los espacios al principio o al final. */
export function normalizarNombre(nombre: string): string {
  return nombre.normalize("NFC").trim().toLowerCase();
}

/** El id del documento de un nombre: Firestore no admite «/» ni los ids «.» y «..». */
function idDeNombre(normalizado: string): string {
  return encodeURIComponent(normalizado).replaceAll(".", "%2E");
}

/**
 * Da de alta un equipo disponible. Comprueba el nombre repetido en la misma transacción que lo crea, así que de dos
 * altas a la vez con el mismo nombre solo sale bien una (ADR 0002).
 */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<EquipoCreado> {
  if (typeof nombre !== "string" || nombre.trim() === "") {
    throw new ErrorDeEquipos(400, "Falta el nombre del equipo");
  }
  const nombreNormalizado = normalizarNombre(nombre);
  const equipo: DocumentoEquipo = { id: randomUUID(), nombre: nombre.trim(), nombreNormalizado };
  await almacen.transaccion(async (tx) => {
    const repetido = await tx.obtener<DocumentoNombre>(NOMBRES, idDeNombre(nombreNormalizado));
    if (repetido) throw new ErrorDeEquipos(409, "Ya hay un equipo con ese nombre");
    tx.guardar(NOMBRES, idDeNombre(nombreNormalizado), { equipoId: equipo.id } satisfies DocumentoNombre);
    tx.guardar(EQUIPOS, equipo.id, equipo);
  });
  return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
}

/** Todos los equipos dados de alta, ordenados por nombre. */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const documentos = await almacen.listar<DocumentoEquipo>(EQUIPOS);
  return documentos
    .map(({ id, nombre }) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. */
export async function obtenerEquipo(almacen: Almacen, id: string): Promise<Equipo | undefined> {
  const documento = await almacen.obtener<DocumentoEquipo>(EQUIPOS, id);
  return documento ? { id: documento.id, nombre: documento.nombre } : undefined;
}
