// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];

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

/** La fecha AAAA-MM-DD de ese momento en Madrid. */
export function fechaEnMadrid(momento: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    momento,
  );
}

/**
 * Los préstamos vencidos: equipos prestados con la fecha de devolución anterior a hoy (AAAA-MM-DD en Madrid), del más
 * antiguo al más reciente (contexto.md, «Invariantes»).
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const nombres = new Map(equipos.map((e) => [e.id, e.nombre]));
  return estados
    .filter((e) => e.estado === "prestado" && e.devolucion < hoy && nombres.has(e.equipoId))
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion))
    .map((e) => ({ id: e.equipoId, nombre: nombres.get(e.equipoId) ?? "", persona: e.persona, devolucion: e.devolucion }));
}
