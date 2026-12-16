// Lógica interna del contexto «equipos»: los demás contextos no pueden importar este fichero.
import { createHash, randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoNuevo = components["schemas"]["EquipoNuevo"];
export type ErrorDeEquipos = components["schemas"]["Error"];

/** Un equipo de la oficina, con su id y su nombre (glosario: «Equipo»). */
export interface Device {
  id: string;
  nombre: string;
}

interface DocumentoNombre {
  equipoId: string;
}

export const EQUIPOS = "equipos_equipos";
export const NOMBRES = "equipos_nombres";

export const FALTA_EL_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";
export const SOLO_IT = "Solo IT puede hacer esto.";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** El nombre en minúsculas y sin espacios al principio ni al final: solo sirve para comparar. */
export function normalizedName(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** El id del documento del nombre: el SHA-256 en hexadecimal del nombre normalizado (ADR 0003). */
function idDelNombre(nombre: string): string {
  return createHash("sha256").update(normalizedName(nombre)).digest("hex");
}

/**
 * Si el correo es de una cuenta de IT: está en `CORREOS_IT`, separada por comas, sin distinguir mayúsculas.
 * Sin la variable, o vacía, nadie es de IT (ADR 0004).
 */
export function esDeIT(correo: string, correosIT: string | undefined = process.env.CORREOS_IT): boolean {
  const buscado = correo.trim().toLowerCase();
  if (!buscado || !correosIT) return false;
  return correosIT
    .split(",")
    .map((itAccount) => itAccount.trim().toLowerCase())
    .some((itAccount) => itAccount === buscado);
}

export type ResultadoAlta =
  | { status: 201; cuerpo: EquipoNuevo }
  | { status: 400 | 409; cuerpo: ErrorDeEquipos };

/** El nombre del cuerpo de la petición, o undefined si falta, está vacío, solo tiene espacios o no es texto. */
function nombreDelCuerpo(cuerpo: unknown): string | undefined {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return undefined;
  const nombre = (cuerpo as { nombre?: unknown }).nombre;
  if (typeof nombre !== "string" || !nombre.trim()) return undefined;
  return nombre;
}

/**
 * Da de alta un equipo con el nombre del cuerpo. En una transacción lee el documento del nombre y, si no existe,
 * escribe el del nombre y el del equipo: dos altas a la vez con el mismo nombre dan un 201 y un 409 (ADR 0003).
 * El permiso de IT lo comprueba antes quien llama.
 */
export async function crearEquipo(almacen: Almacen, cuerpo: unknown): Promise<ResultadoAlta> {
  const nombre = nombreDelCuerpo(cuerpo);
  if (nombre === undefined) return { status: 400, cuerpo: { error: FALTA_EL_NOMBRE } };
  const idNombre = idDelNombre(nombre);
  return almacen.transaccion<ResultadoAlta>(async (tx) => {
    if (await tx.obtener<DocumentoNombre>(NOMBRES, idNombre)) {
      return { status: 409, cuerpo: { error: NOMBRE_REPETIDO } };
    }
    const equipo: Device = { id: randomUUID(), nombre: nombre.trim() };
    tx.guardar(NOMBRES, idNombre, { equipoId: equipo.id } satisfies DocumentoNombre);
    tx.guardar(EQUIPOS, equipo.id, equipo);
    return { status: 201, cuerpo: { ...equipo, estado: "disponible" } };
  });
}

/** Todos los equipos, con `id` y `nombre`. */
export async function listarEquipos(almacen: Almacen): Promise<Device[]> {
  const equipos = await almacen.listar<Device>(EQUIPOS);
  return equipos.map(({ id, nombre }) => ({ id, nombre }));
}

/** Un equipo, o undefined si no existe. Un id sin forma de UUID no llega a la base. */
export async function obtenerEquipo(almacen: Almacen, id: string): Promise<Device | undefined> {
  if (!UUID.test(id)) return undefined;
  const equipo = await almacen.obtener<Device>(EQUIPOS, id);
  return equipo ? { id: equipo.id, nombre: equipo.nombre } : undefined;
}
