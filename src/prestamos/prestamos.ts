// Lógica interna del contexto «prestamos»: el préstamo activo de cada equipo (ADR 0001). Los demás contextos no pueden
// importar este fichero: lo que usan sale por index.ts.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

type EquipoConEstado = components["schemas"]["Equipo"];
type Vencido = components["schemas"]["Vencido"];

/** El préstamo activo de un equipo; el documento tiene como id el del equipo (ADR 0001). */
export interface PrestamoActivo {
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
}

/** El resultado de pedir un equipo: el equipo reservado, o por qué no se ha podido (HU-SOL-01). */
export type ResultadoSolicitud = { ok: true; equipo: EquipoConEstado } | { ok: false; motivo: "no-existe" | "no-disponible" };

/** El resultado de entregar un equipo: el equipo prestado, o por qué no se ha podido (HU-SOL-03). */
export type ResultadoEntrega = { ok: true; equipo: EquipoConEstado } | { ok: false; motivo: "no-existe" | "no-reservado" };

/** El resultado de apuntar la devolución: el equipo disponible, o por qué no se ha podido (HU-MOS-02). */
export type ResultadoDevolucion = { ok: true; equipo: EquipoConEstado } | { ok: false; motivo: "no-existe" | "no-prestado" };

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

/**
 * Pone un préstamo activo a un equipo, si no tiene ninguno. El documento del préstamo activo tiene como id el del equipo y
 * se comprueba dentro de la transacción: si ya existe, el equipo no está disponible (ADR 0001).
 */
async function ocuparEquipo(almacen: Almacen, id: string, prestamo: PrestamoActivo): Promise<ResultadoSolicitud> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  return almacen.transaccion<ResultadoSolicitud>(async (tx) => {
    if (await tx.obtener(PRESTAMOS_ACTIVOS, id)) return { ok: false, motivo: "no-disponible" };
    tx.guardar(PRESTAMOS_ACTIVOS, id, prestamo);
    return { ok: true, equipo: { id, nombre: equipo.nombre, ...prestamo } };
  });
}

/** Reserva un equipo disponible a nombre de quien lo pide, hasta que IT lo entrega (HU-SOL-01). */
export function solicitarEquipo(almacen: Almacen, id: string, persona: string, devolucion: string): Promise<ResultadoSolicitud> {
  return ocuparEquipo(almacen, id, { estado: "reservado", persona, devolucion });
}

/**
 * Presta un equipo disponible en el mostrador a la persona que indica IT, con la fecha de devolución que pone IT, que puede
 * ser anterior a hoy (HU-MOS-01). Con el mismo control de concurrencia que la solicitud (ADR 0001).
 */
export function prestarEquipo(almacen: Almacen, id: string, persona: string, devolucion: string): Promise<ResultadoSolicitud> {
  return ocuparEquipo(almacen, id, { estado: "prestado", persona, devolucion });
}

/**
 * Entrega un equipo reservado: pasa a prestado con la misma persona y fecha de devolución de la solicitud (HU-SOL-03).
 * Se comprueba dentro de la transacción que sigue reservado, para que no se entregue dos veces ni se entregue lo que IT
 * ya ha devuelto.
 */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<ResultadoEntrega> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  return almacen.transaccion<ResultadoEntrega>(async (tx) => {
    const prestamo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, id);
    if (prestamo?.estado !== "reservado") return { ok: false, motivo: "no-reservado" };
    const entregado: PrestamoActivo = { ...prestamo, estado: "prestado" };
    tx.guardar(PRESTAMOS_ACTIVOS, id, entregado);
    return { ok: true, equipo: { id, nombre: equipo.nombre, ...entregado } };
  });
}

/**
 * Apunta la devolución de un equipo prestado: se borra su préstamo activo y vuelve a estar disponible, sin persona ni fecha
 * (HU-MOS-02). Se comprueba dentro de la transacción que sigue prestado, para que no se apunte dos veces.
 */
export async function devolverEquipo(almacen: Almacen, id: string): Promise<ResultadoDevolucion> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  return almacen.transaccion<ResultadoDevolucion>(async (tx) => {
    const prestamo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, id);
    if (prestamo?.estado !== "prestado") return { ok: false, motivo: "no-prestado" };
    tx.borrar(PRESTAMOS_ACTIVOS, id);
    return { ok: true, equipo: { id, nombre: equipo.nombre, estado: "disponible" } };
  });
}

/** La fecha de hoy en Madrid como AAAA-MM-DD, para comparar con las fechas de devolución (RQ.010). */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora);
}

/** Los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente (HU-SEG-01). */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const equipos = await equiposConEstado(almacen);
  const vencidos = equipos.flatMap((equipo): Vencido[] =>
    equipo.estado === "prestado" && equipo.persona !== undefined && equipo.devolucion !== undefined && equipo.devolucion < hoy
      ? [{ id: equipo.id, nombre: equipo.nombre, persona: equipo.persona, devolucion: equipo.devolucion }]
      : [],
  );
  return vencidos.sort((a, b) => (a.devolucion < b.devolucion ? -1 : a.devolucion > b.devolucion ? 1 : 0));
}
