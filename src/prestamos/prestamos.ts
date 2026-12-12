// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarDatosDeEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];

/** El préstamo activo de un equipo: uno como mucho por equipo, con el id del equipo (ADR 0001). */
export interface PrestamoActivo {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
}

// Colecciones del contexto, con su id delante (lib/datos.ts).
export const PRESTAMOS_ACTIVOS = "prestamos_prestamosActivos";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";

/** La fecha de hoy en Madrid, AAAA-MM-DD, para el instante dado (por defecto, ahora). */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/**
 * Los equipos dados de alta con su estado: disponible si no tienen préstamo activo y, si lo tienen, el estado del
 * préstamo con su persona y su devolución.
 */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, activos] = await Promise.all([listarDatosDeEquipos(almacen), almacen.listar<PrestamoActivo>(PRESTAMOS_ACTIVOS)]);
  const activoDe = new Map(activos.map((a) => [a.equipoId, a]));
  return equipos.map(({ id, nombre }): Equipo => {
    const activo = activoDe.get(id);
    if (!activo) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: activo.estado, persona: activo.persona, devolucion: activo.devolucion };
  });
}

/**
 * Los préstamos vencidos: equipos prestados con devolución anterior a hoy (AAAA-MM-DD, en Madrid), del más antiguo al
 * más reciente.
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const equipos = await listarEquipos(almacen);
  return equipos
    .filter((e) => e.estado === "prestado" && e.devolucion !== undefined && e.devolucion < hoy)
    .map((e): Vencido => ({ id: e.id, nombre: e.nombre, persona: e.persona ?? "", devolucion: e.devolucion ?? "" }))
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}
