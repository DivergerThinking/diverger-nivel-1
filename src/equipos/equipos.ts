// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type NuevoEquipo = components["schemas"]["NuevoEquipo"];
export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo del inventario: su id y su nombre. */
export interface Equipo {
  id: string;
  nombre: string;
}

/** Colecciones del contexto (ADR 0003): los equipos y un documento por nombre normalizado. */
export const EQUIPOS = "equipos";
export const NOMBRES = "equipos_nombres";

export const FALTA_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";
export const SOLO_IT = "Solo IT puede hacer esto.";

/** Dos nombres son el mismo si solo cambian las mayúsculas o los espacios al principio o al final. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** Si el correo es de una cuenta de IT: está en CORREOS_IT (separados por comas), sin distinguir mayúsculas. */
export function esCuentaDeIt(email: string, correosIt: string | undefined): boolean {
  const correo = email.trim().toLowerCase();
  if (!correo) return false;
  return (correosIt ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .some((c) => c === correo);
}

export type ResultadoAlta =
  | { tipo: "creado"; equipo: EquipoCreado }
  | { tipo: "error"; status: 400 | 409; error: string };

/**
 * Da de alta un equipo con su nombre. El equipo y su nombre normalizado se guardan en la misma transacción, así que
 * dos altas a la vez con el mismo nombre no salen bien las dos (ADR 0003).
 */
export async function darDeAltaEquipo(almacen: Almacen, cuerpo: unknown): Promise<ResultadoAlta> {
  const nombre = nombreDelCuerpo(cuerpo);
  if (!nombre) return { tipo: "error", status: 400, error: FALTA_NOMBRE };
  const clave = normalizarNombre(nombre);
  return almacen.transaccion(async (tx): Promise<ResultadoAlta> => {
    const existente = await tx.obtener<{ idEquipo: string }>(NOMBRES, clave);
    if (existente) return { tipo: "error", status: 409, error: NOMBRE_REPETIDO };
    const id = randomUUID();
    // El id va también dentro del documento: listar devuelve los documentos sin su clave.
    tx.guardar(EQUIPOS, id, { id, nombre });
    tx.guardar(NOMBRES, clave, { idEquipo: id });
    return { tipo: "creado", equipo: { id, nombre, estado: "disponible" } };
  });
}

/** Todos los equipos dados de alta, ordenados por nombre. */
export async function listarEquipos(almacen: Pick<Almacen, "listar">): Promise<Equipo[]> {
  const equipos = await almacen.listar<Equipo>(EQUIPOS);
  return equipos.map(({ id, nombre }) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** El equipo con ese id, o undefined si no existe. Sirve también dentro de una transacción. */
export async function obtenerEquipo(lectura: Lectura, id: string): Promise<Equipo | undefined> {
  const documento = await lectura.obtener<{ nombre: string }>(EQUIPOS, id);
  return documento ? { id, nombre: documento.nombre } : undefined;
}

function nombreDelCuerpo(cuerpo: unknown): string {
  if (!cuerpo || typeof cuerpo !== "object") return "";
  const { nombre } = cuerpo as NuevoEquipo;
  return typeof nombre === "string" ? nombre.trim() : "";
}
