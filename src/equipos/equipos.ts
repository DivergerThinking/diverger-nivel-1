// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** Lo que otros contextos leen de un equipo: su id y su nombre. */
export interface DatosEquipo {
  id: string;
  nombre: string;
}

interface EquipoGuardado extends DatosEquipo {
  nombreNormalizado: string;
}

// Colecciones del contexto, con su id delante (lib/datos.ts): los equipos y la unicidad de su nombre normalizado.
const EQUIPOS = "equipos_equipos";
const NOMBRES = "equipos_nombresDeEquipo";

export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTA_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";

/** Un error del contexto con el código HTTP y el mensaje que da la API. */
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
 * Si el correo es de una cuenta de IT: está en la lista CORREOS_IT, separada por comas, sin importar las mayúsculas ni
 * los espacios alrededor. La lista la fija el despliegue; sin ella, nadie es de IT.
 */
export function esDeIt(correo: string, correosIt: string = process.env.CORREOS_IT ?? ""): boolean {
  const buscado = correo.trim().toLowerCase();
  if (!buscado) return false;
  return correosIt
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .some((c) => c === buscado);
}

/** El nombre con el que se comparan dos equipos: sin espacios al principio ni al final y en minúsculas. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

// El id del documento de unicidad: el nombre normalizado, codificado para que sea un id válido en cualquier base.
const idDeNombre = (normalizado: string): string => `n-${encodeURIComponent(normalizado)}`;

/**
 * Da de alta un equipo disponible. El nombre es obligatorio y único sin contar mayúsculas ni espacios alrededor: el
 * documento de unicidad se crea en la misma transacción que el equipo, así que dos altas a la vez con el mismo nombre
 * no salen bien las dos (ADR 0001).
 */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<Equipo> {
  if (typeof nombre !== "string" || !nombre.trim()) throw new ErrorDeEquipos(400, FALTA_NOMBRE);
  const nombreNormalizado = normalizarNombre(nombre);
  const id = randomUUID();
  return almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, idDeNombre(nombreNormalizado))) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    const equipo: EquipoGuardado = { id, nombre, nombreNormalizado };
    tx.guardar(EQUIPOS, id, equipo);
    tx.guardar(NOMBRES, idDeNombre(nombreNormalizado), { equipoId: id });
    return { id, nombre, estado: "disponible" };
  });
}

/** Todos los equipos dados de alta, por nombre. */
export async function listarEquipos(almacen: Almacen): Promise<DatosEquipo[]> {
  const equipos = await almacen.listar<EquipoGuardado>(EQUIPOS);
  return equipos.map(({ id, nombre }) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. Sirve también dentro de una transacción de otro contexto. */
export async function obtenerEquipo(lectura: Lectura, id: string): Promise<DatosEquipo | undefined> {
  if (!id || id.includes("/")) return undefined;
  const equipo = await lectura.obtener<EquipoGuardado>(EQUIPOS, id);
  return equipo && { id: equipo.id, nombre: equipo.nombre };
}
