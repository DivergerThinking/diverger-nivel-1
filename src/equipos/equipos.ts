// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type EquipoCreado = components["schemas"]["EquipoCreado"];

/** Un equipo como se guarda: su id, su nombre y su nombre normalizado. */
export interface Equipo {
  id: string;
  nombre: string;
  nombreNormalizado: string;
}

interface DocumentoNombre {
  equipoId: string;
}

const EQUIPOS = "equipos_equipos";
const NOMBRES = "equipos_nombres";

export const MENSAJE_SIN_NOMBRE = "Falta el nombre del equipo";
export const MENSAJE_NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";

/** El nombre sin espacios al principio ni al final y en minúsculas. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** El nombre normalizado codificado para servir de id de documento: puede llevar caracteres como «/». */
function idDeNombre(normalizado: string): string {
  return Buffer.from(normalizado, "utf8").toString("base64url");
}

export type ResultadoAlta =
  | { ok: true; equipo: EquipoCreado }
  | { ok: false; status: 400 | 409; error: string };

/** Da de alta un equipo; el nombre normalizado no puede repetirse, ni con dos altas a la vez. */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<ResultadoAlta> {
  const limpio = typeof nombre === "string" ? nombre.trim() : "";
  if (limpio === "") return { ok: false, status: 400, error: MENSAJE_SIN_NOMBRE };
  const nombreNormalizado = normalizarNombre(limpio);
  const idNombre = idDeNombre(nombreNormalizado);

  return almacen.transaccion<ResultadoAlta>(async (tx) => {
    if (await tx.obtener<DocumentoNombre>(NOMBRES, idNombre)) {
      return { ok: false, status: 409, error: MENSAJE_NOMBRE_REPETIDO };
    }
    const equipo: Equipo = { id: randomUUID(), nombre: limpio, nombreNormalizado };
    tx.guardar(EQUIPOS, equipo.id, equipo);
    tx.guardar(NOMBRES, idNombre, { equipoId: equipo.id } satisfies DocumentoNombre);
    return { ok: true, equipo: { id: equipo.id, nombre: equipo.nombre, estado: "disponible" } };
  });
}

/** La lista de equipos, con su id y su nombre. */
export async function listarEquipos(almacen: Almacen): Promise<Pick<Equipo, "id" | "nombre">[]> {
  const equipos = await almacen.listar<Equipo>(EQUIPOS);
  return equipos.map(({ id, nombre }) => ({ id, nombre }));
}

/** El equipo con ese id, o undefined si no existe. */
export async function obtenerEquipo(almacen: Almacen, id: string): Promise<Pick<Equipo, "id" | "nombre"> | undefined> {
  const equipo = await almacen.obtener<Equipo>(EQUIPOS, id);
  return equipo && { id: equipo.id, nombre: equipo.nombre };
}

/** Si el correo está en CORREOS_IT (correos separados por comas, sin distinguir mayúsculas). */
export function esCuentaDeIt(email: string, correosIt: string | undefined = process.env["CORREOS_IT"]): boolean {
  const buscado = email.trim().toLowerCase();
  return (correosIt ?? "")
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .some((correo) => correo !== "" && correo === buscado);
}
