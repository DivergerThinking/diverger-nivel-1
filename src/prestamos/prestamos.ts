// Lógica interna del contexto «prestamos»: el préstamo activo de cada equipo (ADR 0001). Los demás contextos no pueden
// importar este fichero: lo que usan sale por index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

type EquipoConEstado = components["schemas"]["Equipo"];
type Vencido = components["schemas"]["Vencido"];

/** El préstamo activo de un equipo; el documento tiene como id el del equipo (ADR 0001). */
export interface PrestamoActivo {
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
}

const PRESTAMOS_ACTIVOS = "prestamos_prestamosActivos";

/** Todos los equipos con su estado: disponible si no tienen préstamo activo; si no, el de su préstamo. */
export async function equiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo): Promise<EquipoConEstado> => {
      const prestamo = await almacen.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipo.id);
      if (!prestamo) return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return {
        id: equipo.id,
        nombre: equipo.nombre,
        estado: prestamo.estado,
        persona: prestamo.persona,
        devolucion: prestamo.devolucion,
      };
    }),
  );
}

/** La fecha de hoy en Madrid como AAAA-MM-DD, para comparar con las fechas de devolución (RQ.010). */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora);
}

/** Los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente (HU-SEG-01). */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const equipos = await equiposConEstado(almacen);
  const vencidos = equipos.flatMap((equipo): Vencido[] =>
    equipo.estado === "prestado" && equipo.persona !== undefined && equipo.devolucion !== undefined && equipo.devolucion < hoy
      ? [{ id: equipo.id, nombre: equipo.nombre, persona: equipo.persona, devolucion: equipo.devolucion }]
      : [],
  );
  return vencidos.sort((a, b) => (a.devolucion < b.devolucion ? -1 : a.devolucion > b.devolucion ? 1 : 0));
}
