// Lógica interna del contexto «Equipos»: los demás contextos no pueden importar este fichero, solo index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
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

interface DocumentoNombre {
  idEquipo: string;
}

/** Los equipos dados de alta: { id, nombre, nombreNormalizado }. */
const EQUIPOS = "equipos";
/** Un documento por nombre normalizado: sostiene la unicidad del nombre dentro de una transacción. */
const NOMBRES = "equipos_nombres";

export const FALTA_NOMBRE = "Falta el nombre del equipo";
export const NOMBRE_REPETIDO = "Ya hay un equipo con ese nombre";
export const SOLO_IT = "Solo IT puede hacer esto.";

export class ErrorDeEquipos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDeEquipos";
  }
}

/** Dos nombres son el mismo si solo cambian mayúsculas o espacios al principio o al final. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/** Si el correo está en la lista de CORREOS_IT (separada por comas), sin distinguir mayúsculas. */
export function esCuentaDeIt(email: string, correosIt: string | undefined): boolean {
  const buscado = email.trim().toLowerCase();
  if (!buscado) return false;
  return (correosIt ?? "")
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .some((correo) => correo === buscado);
}

/** El id del documento de un nombre: sin «/» y nunca «.» ni «..», que Firestore no admite. */
function idDeNombre(nombreNormalizado: string): string {
  return `n-${encodeURIComponent(nombreNormalizado)}`;
}

/** Da de alta un equipo con un nombre no vacío y único; queda disponible. */
export async function crearEquipo(almacen: Almacen, nombre: unknown): Promise<EquipoCreado> {
  const limpio = typeof nombre === "string" ? nombre.trim() : "";
  if (!limpio) throw new ErrorDeEquipos(400, FALTA_NOMBRE);
  const nombreNormalizado = normalizarNombre(limpio);
  const id = randomUUID();
  await almacen.transaccion(async (tx) => {
    const existente = await tx.obtener<DocumentoNombre>(NOMBRES, idDeNombre(nombreNormalizado));
    if (existente) throw new ErrorDeEquipos(409, NOMBRE_REPETIDO);
    const documento: DocumentoEquipo = { id, nombre: limpio, nombreNormalizado };
    tx.guardar(EQUIPOS, id, documento);
    tx.guardar(NOMBRES, idDeNombre(nombreNormalizado), { idEquipo: id } satisfies DocumentoNombre);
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
  if (!id) return undefined;
  const documento = await almacen.obtener<DocumentoEquipo>(EQUIPOS, id);
  return documento ? { id: documento.id, nombre: documento.nombre } : undefined;
}
