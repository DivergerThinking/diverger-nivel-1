// Entregar un equipo reservado (HU-PRE-02, solo IT): el préstamo activo pasa a prestado con la misma persona y fecha de
// devolución de la solicitud, y su entrada del historial también. Todo en una transacción: si dos técnicos lo entregan
// a la vez, el segundo ya lo encuentra prestado.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { obtenerEquipo } from "../equipos/index.js";
import { PRESTAMOS_ACTIVOS, type EquipoConEstado, type PrestamoActivo } from "./equipos.js";
import { ErrorDePrestamos, HISTORIAL, NO_EXISTE, type EntradaDeHistorial } from "./solicitudes.js";

export const NO_RESERVADO = "El equipo no está reservado";

/** Entrega el equipo reservado: el equipo tiene que existir y estar reservado. */
export async function entregarEquipo(almacen: Almacen, equipoId: string, ahora: Date): Promise<EquipoConEstado> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const activo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipoId);
    if (activo?.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    const anterior = activo.historialId ? await tx.obtener<EntradaDeHistorial>(HISTORIAL, activo.historialId) : undefined;

    const { persona, devolucion } = activo;
    const historialId = activo.historialId ?? randomUUID();
    const entrada: EntradaDeHistorial = { equipoId, persona, devolucion, estado: "prestado", creadoEn: anterior?.creadoEn ?? ahora.toISOString() };
    tx.guardar(PRESTAMOS_ACTIVOS, equipoId, { ...activo, estado: "prestado", historialId } satisfies PrestamoActivo);
    tx.guardar(HISTORIAL, historialId, entrada);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
  });
}
