// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarEquiposDados } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];

export const SIN_SESION = "Inicia sesión con Google.";

const PRESTAMOS = "prestamos_prestamos";
const OCUPACIONES = "prestamos_ocupaciones";

/** Un préstamo, como se guarda en prestamos_prestamos. */
export interface Prestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

/** El préstamo activo de un equipo, como se guarda en prestamos_ocupaciones con id el del equipo. */
export interface Ocupacion {
  prestamoId: string;
}

/**
 * Todos los equipos dados de alta con su estado: disponible sin ocupación; si no, el estado de su préstamo activo con
 * su persona y su fecha de devolución. Ordenados por nombre.
 */
export async function listarEquipos(almacen: Almacen): Promise<EquipoConEstado[]> {
  const [equipos, ocupaciones, prestamos] = await Promise.all([
    listarEquiposDados(almacen),
    almacen.listar<Ocupacion>(OCUPACIONES),
    almacen.listar<Prestamo>(PRESTAMOS),
  ]);
  const activos = new Set(ocupaciones.map((o) => o.prestamoId));
  const prestamoDe = new Map<string, Prestamo>();
  for (const prestamo of prestamos) {
    if (activos.has(prestamo.id)) prestamoDe.set(prestamo.equipoId, prestamo);
  }
  return equipos
    .map(({ id, nombre }): EquipoConEstado => {
      const prestamo = prestamoDe.get(id);
      if (!prestamo || prestamo.estado === "devuelto") return { id, nombre, estado: "disponible" };
      return { id, nombre, estado: prestamo.estado, persona: prestamo.persona, devolucion: prestamo.devolucion };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
