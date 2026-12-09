// Lógica interna del contexto: los demás contextos no pueden importar este fichero (ADR 0002 y contexto.md).
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";

export type Estado = "disponible" | "reservado" | "prestado";

/** Quién tiene un equipo que no está disponible, y hasta cuándo. Un documento por equipo, con el id del equipo. */
export interface Situacion {
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
}

export interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: Estado;
  persona?: string;
  devolucion?: string;
}

/** La colección del contexto, como la describe spec/contextos/prestamos/contexto.md. */
const SITUACIONES = "prestamos_equipos";

/** Los equipos dados de alta con su estado: disponible si no tienen situación, y si la tienen, su persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo): Promise<EquipoConEstado> => {
      const situacion = await almacen.obtener<Situacion>(SITUACIONES, equipo.id);
      if (!situacion) return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return {
        id: equipo.id,
        nombre: equipo.nombre,
        estado: situacion.estado,
        persona: situacion.persona,
        devolucion: situacion.devolucion,
      };
    }),
  );
}
