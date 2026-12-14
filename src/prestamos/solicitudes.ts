// Pedir un equipo disponible (HU-PRE-01): queda reservado a nombre de quien lo pide hasta que IT se lo entrega. La
// reserva crea el préstamo activo del equipo solo si no existe, en la misma transacción que la entrada del historial
// (ADR 0002): de dos peticiones a la vez, solo una sale bien.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { obtenerEquipo } from "../equipos/index.js";
import { PRESTAMOS_ACTIVOS, type EquipoConEstado, type PrestamoActivo } from "./equipos.js";
import { esFechaReal, hoyEnMadrid } from "./fechas.js";

/** Una entrada por reserva o préstamo de un equipo, con la fecha en que se creó para ordenarlas. */
export const HISTORIAL = "prestamosHistorial";

export interface EntradaDeHistorial {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creadoEn: string;
}

export const FALTA_FECHA = "Falta la fecha de devolución";
export const FECHA_NO_VALIDA = "La fecha de devolución no es válida";
export const FECHA_PASADA = "La fecha de devolución ya ha pasado";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";

/** Un error de una operación de préstamos con el código HTTP y el mensaje que responde la API. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/**
 * Reserva el equipo a nombre de la persona hasta la devolución. La fecha tiene que venir, existir y no ser anterior a
 * hoy en Madrid (según `ahora`); el equipo tiene que existir y estar disponible.
 */
export async function solicitarEquipo(
  almacen: Almacen,
  equipoId: string,
  persona: string,
  devolucion: unknown,
  ahora: Date,
): Promise<EquipoConEstado> {
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTA_FECHA);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  if (devolucion < hoyEnMadrid(ahora)) throw new ErrorDePrestamos(400, FECHA_PASADA);

  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    if (await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipoId)) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const historialId = randomUUID();
    const activo: PrestamoActivo = { equipoId, estado: "reservado", persona, devolucion, historialId };
    const entrada: EntradaDeHistorial = { equipoId, persona, devolucion, estado: "reservado", creadoEn: ahora.toISOString() };
    tx.guardar(PRESTAMOS_ACTIVOS, equipoId, activo);
    tx.guardar(HISTORIAL, historialId, entrada);
    return { id: equipo.id, nombre: equipo.nombre, estado: activo.estado, persona, devolucion };
  });
}
