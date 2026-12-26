// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero, solo su index.ts.
import { createHash, randomUUID } from "node:crypto";
import { cuentasDeLista } from "../../lib/auth.js";
import type { Almacen, Lectura } from "../../lib/datos.js";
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

/** Colecciones del contexto (spec/contextos/equipos/contexto.md). */
const EQUIPOS = "equipos";
const NOMBRES = "nombresEquipo";

export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTA_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";

/** Un error de una operación del contexto, con el código y el mensaje que responde la API. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/**
 * Si el correo es de una Cuenta de IT: está en la lista CORREOS_IT, separada por comas, sin distinguir mayúsculas ni
 * espacios alrededor.
 */
export function esCuentaDeIt(email: string | undefined, correosIt: string | undefined): boolean {
  return Boolean(email) && cuentasDeLista(correosIt).has((email ?? "").trim().toLowerCase());
}

/** El nombre sin espacios al principio ni al final y en minúsculas: dos nombres son el mismo si coincide. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** El id del documento de un nombre normalizado: un resumen, porque el nombre puede tener «/» u otros caracteres no válidos como id. */
const idDeNombre = (normalizado: string) => createHash("sha256").update(normalizado).digest("hex");

/**
 * Da de alta un equipo con el nombre tal como llega. El nombre es único sin distinguir mayúsculas ni espacios al
 * principio o al final, también con dos altas a la vez: el documento del nombre se crea en la misma transacción (ADR 0003).
 */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<EquipoCreado> {
  if (typeof nombre !== "string" || normalizarNombre(nombre) === "") throw new ErrorDeEquipos(400, FALTA_NOMBRE);
  const nombreNormalizado = normalizarNombre(nombre);
  const idNombre = idDeNombre(nombreNormalizado);
  const id = randomUUID();
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, idNombre)) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    const documento: DocumentoEquipo = { id, nombre, nombreNormalizado };
    tx.guardar(EQUIPOS, id, documento);
    tx.guardar(NOMBRES, idNombre, { id });
  });
  return { id, nombre, estado: "disponible" };
}

/** Todos los equipos dados de alta, en cualquier orden. */
export async function listarEquipos(almacen: Pick<Almacen, "listar">): Promise<Equipo[]> {
  const documentos = await almacen.listar<DocumentoEquipo>(EQUIPOS);
  return documentos.map(({ id, nombre }) => ({ id, nombre }));
}

/** El equipo con ese id, o undefined si no existe. Vale también dentro de una transacción. */
export async function obtenerEquipo(lectura: Lectura, id: string): Promise<Equipo | undefined> {
  const documento = await lectura.obtener<DocumentoEquipo>(EQUIPOS, id);
  return documento ? { id: documento.id, nombre: documento.nombre } : undefined;
}
