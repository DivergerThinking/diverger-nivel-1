// Apuntar la devolución de un equipo prestado (HU-PRE-04, solo IT): el equipo vuelve a estar disponible, sin persona ni
// devolución, y su entrada del historial queda como devuelta. Todo en una transacción: si dos técnicos apuntan la misma
// devolución a la vez, el segundo ya lo encuentra disponible.
import type { Almacen } from "../../lib/datos.js";
import { obtenerEquipo } from "../equipos/index.js";
import { PRESTAMOS_ACTIVOS, type EquipoConEstado, type PrestamoActivo } from "./equipos.js";
import { ErrorDePrestamos, HISTORIAL, NO_EXISTE, type EntradaDeHistorial } from "./solicitudes.js";

export const NO_PRESTADO = "El equipo no está prestado";

/** Apunta la devolución: el equipo tiene que existir y estar prestado (no basta con reservado). */
export async function registrarDevolucion(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const activo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipoId);
    if (activo?.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    const entrada = activo.historialId ? await tx.obtener<EntradaDeHistorial>(HISTORIAL, activo.historialId) : undefined;

    tx.borrar(PRESTAMOS_ACTIVOS, equipoId);
    if (activo.historialId && entrada) tx.guardar(HISTORIAL, activo.historialId, { ...entrada, estado: "devuelto" } satisfies EntradaDeHistorial);
    return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  });
}
