// Lógica interna del contexto «equipos»: el inventario de equipos (HU-INV-01) y su alta, solo de IT (HU-ACC-02).
// Los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { esCuentaDeIT, SOLO_IT } from "./cuentas.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];
type ErrorDeLaApi = components["schemas"]["Error"];

/** Un equipo del inventario. */
export interface Equipo {
  id: string;
  nombre: string;
}

interface DocumentoEquipo extends Equipo {
  nombreNormalizado: string;
}

interface DocumentoNombre {
  id: string;
}

const EQUIPOS = "equipos_equipos";
const NOMBRES = "equipos_nombres";

/** Sin espacios al principio ni al final y en minúsculas (ADR 0002). */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

export type ResultadoAlta = { status: 201; cuerpo: EquipoCreado } | { status: 400 | 403 | 409; cuerpo: ErrorDeLaApi };

/**
 * Da de alta un equipo con su nombre. Solo una cuenta de IT; el nombre es obligatorio y no se repite sin distinguir
 * mayúsculas ni espacios, comprobado en la misma transacción que crea el equipo (ADR 0002).
 */
export async function crearEquipo(
  almacen: Almacen,
  email: string | null | undefined,
  cuerpo: unknown,
  correosIT?: string,
): Promise<ResultadoAlta> {
  if (!esCuentaDeIT(email, correosIT)) return { status: 403, cuerpo: { error: SOLO_IT } };
  const nombre = cuerpo && typeof cuerpo === "object" ? (cuerpo as { nombre?: unknown }).nombre : undefined;
  if (typeof nombre !== "string" || nombre.trim() === "") {
    return { status: 400, cuerpo: { error: "Falta el nombre del equipo" } };
  }
  const nombreNormalizado = normalizarNombre(nombre);
  return almacen.transaccion<ResultadoAlta>(async (tx) => {
    if (await tx.obtener<DocumentoNombre>(NOMBRES, nombreNormalizado)) {
      return { status: 409, cuerpo: { error: "Ya hay un equipo con ese nombre" } };
    }
    const equipo: DocumentoEquipo = { id: randomUUID(), nombre: nombre.trim(), nombreNormalizado };
    tx.guardar(NOMBRES, nombreNormalizado, { id: equipo.id });
    tx.guardar(EQUIPOS, equipo.id, equipo);
    return { status: 201, cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "disponible" } };
  });
}

const aEquipo = ({ id, nombre }: DocumentoEquipo): Equipo => ({ id, nombre });

/** Todos los equipos del inventario, por nombre. */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const documentos = await almacen.listar<DocumentoEquipo>(EQUIPOS);
  return documentos.map(aEquipo).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. Sirve también dentro de una transacción. */
export async function obtenerEquipo(lectura: Lectura, id: string): Promise<Equipo | undefined> {
  const documento = await lectura.obtener<DocumentoEquipo>(EQUIPOS, id);
  return documento ? aEquipo(documento) : undefined;
}
