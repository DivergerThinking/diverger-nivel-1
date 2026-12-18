// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero, solo index.ts.
import { randomUUID } from "node:crypto";
import { cuentasDeLista } from "../../lib/auth.js";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type NuevoEquipo = components["schemas"]["NuevoEquipo"];
export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo del inventario, como lo ven los demás contextos. */
export interface Equipo {
  id: string;
  nombre: string;
}

/** Un equipo como se guarda: con su nombre normalizado. */
interface DocumentoEquipo extends Equipo {
  nombreNormalizado: string;
}

/** Colecciones del contexto, con su id delante (spec/contextos/equipos/contexto.md, ADR 0003). */
export const EQUIPOS = "equipos";
export const NOMBRES = "equipos_nombresDeEquipo";

export const FALTA_EL_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";
export const SOLO_IT = "Solo IT puede hacer esto.";

/** Un error del alta con su código HTTP y el mensaje que ve la persona. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** El nombre sin espacios en los extremos y en minúsculas: dos nombres son el mismo si lo es su nombre normalizado. */
export function normalizarNombre(nombre: string): string {
  return nombre.normalize("NFC").trim().toLowerCase();
}

/** Si el correo es de una cuenta de IT: está en la lista CORREOS_IT, sin distinguir mayúsculas. */
export function esCuentaDeIT(email: string, correosIT: string | undefined): boolean {
  return cuentasDeLista(correosIT).has(email.trim().toLowerCase());
}

/**
 * Da de alta un equipo disponible. Lee y escribe el nombre normalizado en una transacción, así que con dos altas del
 * mismo nombre a la vez solo una sale bien (ADR 0003).
 */
export async function crearEquipo(almacen: Almacen, nuevo: unknown): Promise<EquipoCreado> {
  const nombre = typeof nuevo === "object" && nuevo !== null ? (nuevo as NuevoEquipo).nombre : undefined;
  if (typeof nombre !== "string" || nombre.trim() === "") throw new ErrorDeEquipos(400, FALTA_EL_NOMBRE);
  const equipo: DocumentoEquipo = { id: randomUUID(), nombre: nombre.trim(), nombreNormalizado: normalizarNombre(nombre) };
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, equipo.nombreNormalizado)) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    tx.guardar(NOMBRES, equipo.nombreNormalizado, { id: equipo.id });
    tx.guardar(EQUIPOS, equipo.id, equipo);
  });
  return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
}

const aEquipo = ({ id, nombre }: DocumentoEquipo): Equipo => ({ id, nombre });

/** Todos los equipos del inventario, por nombre. */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const equipos = await almacen.listar<DocumentoEquipo>(EQUIPOS);
  return equipos.map(aEquipo).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. Acepta también una transacción del contexto que lo pide. */
export async function obtenerEquipo(almacen: Lectura, id: string): Promise<Equipo | undefined> {
  const equipo = await almacen.obtener<DocumentoEquipo>(EQUIPOS, id);
  return equipo && aEquipo(equipo);
}
