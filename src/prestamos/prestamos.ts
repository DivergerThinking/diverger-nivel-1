// Lógica interna del contexto «Préstamos»: los demás contextos no pueden importar este fichero, solo index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarInventario } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
type Estado = Equipo["estado"];

/** La situación de un equipo: un documento por equipo, con el id del equipo. Sin documento, está disponible. */
export interface Situacion {
  id: string;
  estado: Estado;
  persona?: string;
  devolucion?: string;
}

/** Las situaciones de los equipos, escritas solo por este contexto. */
export const SITUACIONES = "prestamos_situaciones";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";

/** Cuenta de IT: el correo está en la lista de CORREOS_IT (separada por comas), sin distinguir mayúsculas. */
export function esCuentaDeIt(email: string, correosIt: string | undefined): boolean {
  const buscado = email.trim().toLowerCase();
  if (!buscado) return false;
  return (correosIt ?? "")
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .some((correo) => correo === buscado);
}

/** El día de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** Un equipo con su situación: persona y devolución solo si está reservado o prestado. */
function conSituacion(id: string, nombre: string, situacion: Situacion | undefined): Equipo {
  if (!situacion || situacion.estado === "disponible") return { id, nombre, estado: "disponible" };
  const equipo: Equipo = { id, nombre, estado: situacion.estado };
  if (situacion.persona !== undefined) equipo.persona = situacion.persona;
  if (situacion.devolucion !== undefined) equipo.devolucion = situacion.devolucion;
  return equipo;
}

/** Todos los equipos del inventario, por nombre, con su estado y, si están reservados o prestados, persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, situaciones] = await Promise.all([
    listarInventario(almacen),
    almacen.listar<Situacion>(SITUACIONES),
  ]);
  const porEquipo = new Map(situaciones.map((s) => [s.id, s]));
  return equipos.map(({ id, nombre }) => conSituacion(id, nombre, porEquipo.get(id)));
}

/** Los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente. */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const vencidos: Vencido[] = [];
  for (const equipo of await listarEquiposConEstado(almacen)) {
    if (equipo.estado === "prestado" && equipo.persona !== undefined && equipo.devolucion !== undefined && equipo.devolucion < hoy) {
      vencidos.push({ id: equipo.id, nombre: equipo.nombre, persona: equipo.persona, devolucion: equipo.devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}
