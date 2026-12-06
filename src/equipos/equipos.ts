// Lógica interna del contexto «equipos»: los demás contextos usan solo lo que exporta index.ts.
import { createHash, randomUUID } from "node:crypto";
import type { Almacen, Lectura } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo del inventario, con su nombre tal como se dio en el alta. */
export interface Equipo {
  id: string;
  nombre: string;
}

/** Colecciones del contexto, con su id delante (lib/datos.ts). */
export const EQUIPOS = "equipos_equipos";
/** Un documento por nombre normalizado, que reserva el nombre (ADR 0002). */
export const NOMBRES = "equipos_nombres";

export const MENSAJES = {
  faltaNombre: "Falta el nombre del equipo",
  nombreRepetido: "Ya hay un equipo con ese nombre",
  soloIT: "Solo IT puede hacer esto.",
} as const;

/** Un error del alta con su código HTTP y el mensaje que ve la persona. */
export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: 400 | 403 | 409,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** El nombre del equipo para compararlo: sin espacios en los extremos y en minúsculas (ADR 0002). */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** Id del documento del nombre: un resumen del nombre normalizado, válido como id de Firestore sea cual sea el nombre. */
function claveDeNombre(nombre: string): string {
  return createHash("sha256").update(normalizarNombre(nombre)).digest("hex");
}

/**
 * Si el correo es de una Cuenta de IT: está en CORREOS_IT, una lista separada por comas que se fija en la configuración
 * del despliegue. Se compara sin distinguir mayúsculas.
 */
export function esCuentaDeIT(email: string, correosIT: string = process.env.CORREOS_IT ?? ""): boolean {
  const correo = email.trim().toLowerCase();
  if (!correo) return false;
  return correosIT.split(",").some((c) => c.trim().toLowerCase() === correo);
}

/** El nombre del cuerpo de la petición, o null si falta, no es texto o está vacío. */
function nombreDe(cuerpo: unknown): string | null {
  if (typeof cuerpo !== "object" || cuerpo === null || !("nombre" in cuerpo)) return null;
  const { nombre } = cuerpo;
  return typeof nombre === "string" && nombre.trim() !== "" ? nombre : null;
}

/**
 * Da de alta un equipo con el nombre del cuerpo. El nombre se reserva en la misma transacción que el equipo, así que
 * dos altas a la vez con el mismo nombre no salen bien las dos (ADR 0002).
 */
export async function darDeAlta(almacen: Almacen, cuerpo: unknown, nuevoId: () => string = randomUUID): Promise<EquipoCreado> {
  const nombre = nombreDe(cuerpo);
  if (nombre === null) throw new ErrorDeEquipos(400, MENSAJES.faltaNombre);
  const clave = claveDeNombre(nombre);
  return almacen.transaccion(async (tx) => {
    if (await tx.obtener(NOMBRES, clave)) throw new ErrorDeEquipos(409, MENSAJES.nombreRepetido);
    const id = nuevoId();
    tx.guardar(NOMBRES, clave, { nombre: normalizarNombre(nombre), id });
    tx.guardar(EQUIPOS, id, { id, nombre } satisfies Equipo);
    return { id, nombre, estado: "disponible" as const };
  });
}

/** Un id que puede ser de un equipo: los ids los genera el alta, así que otro texto no llega a la base. */
const ID = /^[A-Za-z0-9-]{1,64}$/;

/** El equipo con ese id, o undefined si no existe. Sirve dentro y fuera de una transacción. */
export async function obtenerEquipo(lectura: Lectura, id: string): Promise<Equipo | undefined> {
  if (!ID.test(id)) return undefined;
  const equipo = await lectura.obtener<Equipo>(EQUIPOS, id);
  return equipo ? { id: equipo.id, nombre: equipo.nombre } : undefined;
}

/** Todos los equipos del inventario, ordenados por nombre. */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const equipos = await almacen.listar<Equipo>(EQUIPOS);
  return equipos
    .map(({ id, nombre }) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
