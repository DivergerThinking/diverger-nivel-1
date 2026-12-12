// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];

/** El estado de un equipo reservado o prestado. Sin documento, el equipo está disponible (contexto.md, «Persistencia»). */
export interface DocumentoEstado {
  equipoId: string;
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  prestamoId: string;
}

/** Un documento por equipo, con el id del equipo (ADR 0002). */
export const ESTADOS = "prestamos_estadosEquipo";

/** Los equipos dados de alta, por nombre, con su estado y, si están reservados o prestados, la persona y la devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const porEquipo = new Map(estados.map((e) => [e.equipoId, e]));
  return equipos.map(({ id, nombre }) => {
    const estado = porEquipo.get(id);
    return estado
      ? { id, nombre, estado: estado.estado, persona: estado.persona, devolucion: estado.devolucion }
      : { id, nombre, estado: "disponible" };
  });
}
