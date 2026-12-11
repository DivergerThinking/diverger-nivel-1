// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo de la oficina, como se guarda en equipos_equipos. */
export interface Equipo {
  id: string;
  nombre: string;
}

const EQUIPOS = "equipos_equipos";
const NOMBRES = "equipos_nombres";

export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTA_EL_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";

/** Un error de una operación de equipos, con el código HTTP y el mensaje del contrato. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** Las cuentas de IT de CORREOS_IT, separadas por comas, en minúsculas y sin espacios. */
export function correosDeIT(valor: string | undefined): Set<string> {
  return new Set(
    (valor ?? "")
      .split(",")
      .map((correo) => correo.trim().toLowerCase())
      .filter((correo) => correo !== ""),
  );
}

/** Si el correo es de una cuenta de IT; dos correos son el mismo aunque cambien las mayúsculas. */
export function esDeIT(correo: string, correosIT: Set<string>): boolean {
  return correosIT.has(correo.trim().toLowerCase());
}

/** El nombre sin espacios al principio ni al final y en minúsculas: dos equipos no lo comparten. */
export function nombreNormalizado(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/**
 * Da de alta un equipo. En una transacción lee el documento de su nombre normalizado y, si no existe, guarda ese
 * documento y el equipo: así dos altas a la vez con el mismo nombre no crean dos equipos (ADR 0002).
 */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<EquipoCreado> {
  const limpio = typeof nombre === "string" ? nombre.trim() : "";
  if (limpio === "") throw new ErrorDeEquipos(400, FALTA_EL_NOMBRE);
  const clave = nombreNormalizado(limpio);
  return almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, clave)) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    const equipo: Equipo = { id: randomUUID(), nombre: limpio };
    tx.guardar(NOMBRES, clave, { equipoId: equipo.id });
    tx.guardar(EQUIPOS, equipo.id, equipo);
    return { ...equipo, estado: "disponible" };
  });
}

/** Todos los equipos dados de alta, en cualquier orden. */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const equipos = await almacen.listar<Equipo>(EQUIPOS);
  return equipos.map(({ id, nombre }) => ({ id, nombre }));
}

/** El equipo con ese id, o undefined si no existe. */
export async function obtenerEquipo(almacen: Lectura, id: string): Promise<Equipo | undefined> {
  const equipo = await almacen.obtener<Equipo>(EQUIPOS, id);
  return equipo ? { id: equipo.id, nombre: equipo.nombre } : undefined;
}
