// Lógica interna del contexto «prestamos»: el préstamo activo de cada equipo (ADR 0001). Los demás contextos no pueden
// importar este fichero: lo que usan sale por index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

type EquipoConEstado = components["schemas"]["Equipo"];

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
