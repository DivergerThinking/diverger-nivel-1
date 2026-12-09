// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";

export type EstadoEquipo = "disponible" | "reservado" | "prestado";

export interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: EstadoEquipo;
  persona?: string;
  devolucion?: string;
}

/** Documento de la colección estadosEquipo: uno por equipo, con id el del equipo. */
interface DocumentoEstado {
  estado: EstadoEquipo;
  persona?: string;
  devolucion?: string;
}

const ESTADOS = "estadosEquipo";

/** Los equipos con su estado; un equipo sin documento de estado está disponible. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo): Promise<EquipoConEstado> => {
      const documento = await almacen.obtener<DocumentoEstado>(ESTADOS, equipo.id);
      if (!documento || documento.estado === "disponible") return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return {
        id: equipo.id,
        nombre: equipo.nombre,
        estado: documento.estado,
        ...(documento.persona !== undefined ? { persona: documento.persona } : {}),
        ...(documento.devolucion !== undefined ? { devolucion: documento.devolucion } : {}),
      };
    }),
  );
}
