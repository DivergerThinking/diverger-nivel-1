// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarEquiposDados, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type PrestamoVencido = components["schemas"]["PrestamoVencido"];

/** Una ocupación como se guarda: un documento por equipo reservado o prestado, con el id del equipo. */
export interface Ocupacion {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
  prestamoId: string;
}

export const OCUPACIONES = "prestamos_ocupaciones";

export const MENSAJE_SOLO_IT = "Solo IT puede hacer esto.";
export const MENSAJE_NO_EXISTE = "No existe el equipo";
export const MENSAJE_NO_RESERVADO = "El equipo no está reservado";
export const MENSAJE_NO_PRESTADO = "El equipo no está prestado";

export type ResultadoEquipo = { ok: true; equipo: Equipo } | { ok: false; status: 404 | 409; error: string };

/** Entrega un equipo reservado: pasa a prestado con la misma persona y devolución. */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<ResultadoEquipo> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  return almacen.transaccion<ResultadoEquipo>(async (tx) => {
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, id);
    if (ocupacion?.estado !== "reservado") return { ok: false, status: 409, error: MENSAJE_NO_RESERVADO };
    tx.guardar(OCUPACIONES, id, { ...ocupacion, estado: "prestado" } satisfies Ocupacion);
    return {
      ok: true,
      equipo: { id, nombre: existente.nombre, estado: "prestado", persona: ocupacion.persona, devolucion: ocupacion.devolucion },
    };
  });
}

/** Apunta la devolución de un equipo prestado: queda disponible, sin persona ni devolución. */
export async function devolverEquipo(almacen: Almacen, id: string): Promise<ResultadoEquipo> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  return almacen.transaccion<ResultadoEquipo>(async (tx) => {
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, id);
    if (ocupacion?.estado !== "prestado") return { ok: false, status: 409, error: MENSAJE_NO_PRESTADO };
    tx.borrar(OCUPACIONES, id);
    return { ok: true, equipo: { id, nombre: existente.nombre, estado: "disponible" } };
  });
}

/** Hoy como AAAA-MM-DD. */
export function hoy(ahora: Date = new Date()): string {
  return ahora.toISOString().slice(0, 10);
}

/** Los equipos prestados con la devolución anterior a hoy, del más antiguo al más reciente. */
export async function listarVencidos(almacen: Almacen, fecha: string = hoy()): Promise<PrestamoVencido[]> {
  const equipos = await listarEquiposConEstado(almacen);
  return equipos
    .flatMap(({ id, nombre, estado, persona, devolucion }): PrestamoVencido[] =>
      estado === "prestado" && persona !== undefined && devolucion !== undefined && devolucion < fecha
        ? [{ id, nombre, persona, devolucion }]
        : [],
    )
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}

/** Los equipos con su estado; `persona` y `devolucion` solo si están reservados o prestados. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, ocupaciones] = await Promise.all([listarEquiposDados(almacen), almacen.listar<Ocupacion>(OCUPACIONES)]);
  const ocupacionDe = new Map(ocupaciones.map((ocupacion) => [ocupacion.equipoId, ocupacion]));
  return equipos.map(({ id, nombre }): Equipo => {
    const ocupacion = ocupacionDe.get(id);
    return ocupacion
      ? { id, nombre, estado: ocupacion.estado, persona: ocupacion.persona, devolucion: ocupacion.devolucion }
      : { id, nombre, estado: "disponible" };
  });
}
