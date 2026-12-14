// Prestar un equipo en el mostrador (HU-PRE-03, solo IT): el equipo disponible pasa directamente a prestado a la persona
// que viene, sin solicitud. La fecha de devolución puede ser anterior a hoy, porque IT a veces apunta los préstamos con
// retraso. Como en la solicitud, el préstamo activo se crea solo si no existe, en la misma transacción que su entrada del
// historial (ADR 0002): si una solicitud y un préstamo llegan a la vez, solo uno sale bien.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { obtenerEquipo } from "../equipos/index.js";
import { PRESTAMOS_ACTIVOS, type EquipoConEstado, type PrestamoActivo } from "./equipos.js";
import { esFechaReal } from "./fechas.js";
import { ErrorDePrestamos, FECHA_NO_VALIDA, HISTORIAL, NO_DISPONIBLE, NO_EXISTE, type EntradaDeHistorial } from "./solicitudes.js";

export const FALTAN_DATOS = "Faltan la persona o la fecha de devolución";

const falta = (valor: unknown) => valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "");

/**
 * Presta el equipo a la persona hasta la devolución. La persona y la fecha tienen que venir y la fecha tiene que existir;
 * el equipo tiene que existir y estar disponible.
 */
export async function prestarEquipo(
  almacen: Almacen,
  equipoId: string,
  persona: unknown,
  devolucion: unknown,
  ahora: Date,
): Promise<EquipoConEstado> {
  if (falta(persona) || falta(devolucion) || typeof persona !== "string") throw new ErrorDePrestamos(400, FALTAN_DATOS);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  const quien = persona.trim();

  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    if (await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipoId)) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const historialId = randomUUID();
    const activo: PrestamoActivo = { equipoId, estado: "prestado", persona: quien, devolucion, historialId };
    const entrada: EntradaDeHistorial = { equipoId, persona: quien, devolucion, estado: "prestado", creadoEn: ahora.toISOString() };
    tx.guardar(PRESTAMOS_ACTIVOS, equipoId, activo);
    tx.guardar(HISTORIAL, historialId, entrada);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: quien, devolucion };
  });
}
