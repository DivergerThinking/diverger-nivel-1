// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type NuevoEquipo = components["schemas"]["NuevoEquipo"];
export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo del inventario, como lo leen los demás contextos. */
export interface Equipo {
  id: string;
  nombre: string;
}

/** El id va también dentro del documento, porque listar no devuelve el id de cada uno. */
interface DocumentoEquipo {
  id: string;
  nombre: string;
  nombreNormalizado: string;
}

const EQUIPOS = "equipos";
/** Un documento por nombre normalizado, que garantiza que no se repite (ADR 0003). */
const NOMBRES = "equipos_nombres";

export const FALTA_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";

/** Un error del alta con el código HTTP y el mensaje del contrato. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: 400 | 409,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** Dos nombres son el mismo si solo se diferencian en mayúsculas o en espacios al principio o al final. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** El id del documento del nombre: sin «/» ni «.», que Firestore no admite en un id. */
function idDeNombre(normalizado: string): string {
  return encodeURIComponent(normalizado).replaceAll(".", "%2E");
}

/** Da de alta un equipo disponible. Lanza ErrorDeEquipos si falta el nombre o ya hay uno con ese nombre. */
export async function crearEquipo(almacen: Almacen, cuerpo: unknown): Promise<EquipoCreado> {
  const nombre = cuerpo && typeof cuerpo === "object" ? (cuerpo as NuevoEquipo).nombre : undefined;
  if (typeof nombre !== "string" || !nombre.trim()) throw new ErrorDeEquipos(400, FALTA_NOMBRE);
  const limpio = nombre.trim();
  const nombreNormalizado = normalizarNombre(limpio);
  const id = randomUUID();
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, idDeNombre(nombreNormalizado))) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    tx.guardar(NOMBRES, idDeNombre(nombreNormalizado), { equipoId: id });
    tx.guardar(EQUIPOS, id, { id, nombre: limpio, nombreNormalizado } satisfies DocumentoEquipo);
  });
  return { id, nombre: limpio, estado: "disponible" };
}

/** Todos los equipos dados de alta, por nombre. */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const documentos = await almacen.listar<DocumentoEquipo>(EQUIPOS);
  return documentos
    .map(({ id, nombre }) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. */
export async function obtenerEquipo(almacen: Almacen, id: string): Promise<Equipo | undefined> {
  const documento = await almacen.obtener<DocumentoEquipo>(EQUIPOS, id);
  return documento ? { id, nombre: documento.nombre } : undefined;
}
