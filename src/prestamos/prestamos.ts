// Lógica interna del contexto «prestamos»: el préstamo activo de cada equipo (ADR 0001) y su historial (HU-SEG-02). Los demás
// contextos no pueden importar este fichero: lo que usan sale por index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen, Transaccion } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

type EquipoConEstado = components["schemas"]["Equipo"];
type Vencido = components["schemas"]["Vencido"];
type EntradaHistorial = components["schemas"]["EntradaHistorial"];

/** El préstamo activo de un equipo; el documento tiene como id el del equipo (ADR 0001). */
export interface PrestamoActivo {
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  /** El id de su entrada del historial (HU-SEG-02). Un préstamo anterior al historial no lo tiene. */
  historialId?: string;
}

/** Una entrada del historial de un equipo: un préstamo, con su estado actual (HU-SEG-02). */
export interface EntradaDelHistorial extends EntradaHistorial {
  equipoId: string;
  /** Cuándo se creó, para ordenar: la más reciente primero. */
  alta: number;
}

/** El resultado de pedir un equipo: el equipo reservado, o por qué no se ha podido (HU-SOL-01). */
export type ResultadoSolicitud = { ok: true; equipo: EquipoConEstado } | { ok: false; motivo: "no-existe" | "no-disponible" };

/** El resultado de entregar un equipo: el equipo prestado, o por qué no se ha podido (HU-SOL-03). */
export type ResultadoEntrega = { ok: true; equipo: EquipoConEstado } | { ok: false; motivo: "no-existe" | "no-reservado" };

/** El resultado de apuntar la devolución: el equipo disponible, o por qué no se ha podido (HU-MOS-02). */
export type ResultadoDevolucion = { ok: true; equipo: EquipoConEstado } | { ok: false; motivo: "no-existe" | "no-prestado" };

/** El resultado de consultar el historial de un equipo, del más reciente al más antiguo (HU-SEG-02). */
export type ResultadoHistorial = { ok: true; entradas: EntradaHistorial[] } | { ok: false; motivo: "no-existe" };

type EstadoHistorial = EntradaHistorial["estado"];

const PRESTAMOS_ACTIVOS = "prestamos_prestamosActivos";
const HISTORIAL = "prestamos_historial";

let ultimaAlta = 0;

/** Una marca que crece en cada llamada, para que dos préstamos en el mismo milisegundo se ordenen igual. */
function nuevaAlta(): number {
  ultimaAlta = Math.max(Date.now(), ultimaAlta + 1);
  return ultimaAlta;
}

/** El equipo como lo enseña la API: su estado y, si está reservado o prestado, su persona y su devolución. */
function aEquipo(id: string, nombre: string, prestamo?: PrestamoActivo): EquipoConEstado {
  if (!prestamo) return { id, nombre, estado: "disponible" };
  return { id, nombre, estado: prestamo.estado, persona: prestamo.persona, devolucion: prestamo.devolucion };
}

/** Todos los equipos con su estado: disponible si no tienen préstamo activo; si no, el de su préstamo. */
export async function equiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo) => aEquipo(equipo.id, equipo.nombre, await almacen.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipo.id))),
  );
}

/**
 * Lee la entrada del historial de un préstamo. Se lee antes de escribir, porque una transacción no lee después de escribir.
 */
function leerEntrada(tx: Transaccion, historialId?: string): Promise<EntradaDelHistorial | undefined> {
  return historialId === undefined ? Promise.resolve(undefined) : tx.obtener<EntradaDelHistorial>(HISTORIAL, historialId);
}

/** Cambia el estado de la entrada leída con leerEntrada. Un préstamo sin entrada no tiene nada que cambiar. */
function cambiarEstadoEnHistorial(
  tx: Transaccion,
  historialId: string | undefined,
  entrada: EntradaDelHistorial | undefined,
  estado: EstadoHistorial,
): void {
  if (historialId !== undefined && entrada) tx.guardar(HISTORIAL, historialId, { ...entrada, estado });
}

/**
 * Pone un préstamo activo a un equipo, si no tiene ninguno, y su entrada del historial. El documento del préstamo activo
 * tiene como id el del equipo y se comprueba dentro de la transacción: si ya existe, el equipo no está disponible (ADR 0001).
 */
async function ocuparEquipo(almacen: Almacen, id: string, prestamo: PrestamoActivo): Promise<ResultadoSolicitud> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  return almacen.transaccion<ResultadoSolicitud>(async (tx) => {
    if (await tx.obtener(PRESTAMOS_ACTIVOS, id)) return { ok: false, motivo: "no-disponible" };
    const historialId = randomUUID();
    const activo: PrestamoActivo = { ...prestamo, historialId };
    const entrada: EntradaDelHistorial = {
      equipoId: id,
      persona: prestamo.persona,
      devolucion: prestamo.devolucion,
      estado: prestamo.estado,
      alta: nuevaAlta(),
    };
    tx.guardar(PRESTAMOS_ACTIVOS, id, activo);
    tx.guardar(HISTORIAL, historialId, entrada);
    return { ok: true, equipo: aEquipo(id, equipo.nombre, activo) };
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
 * Entrega un equipo reservado: pasa a prestado con la misma persona y fecha de devolución de la solicitud (HU-SOL-03), y su
 * entrada del historial también. Se comprueba dentro de la transacción que sigue reservado, para que no se entregue dos veces
 * ni se entregue lo que IT ya ha devuelto.
 */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<ResultadoEntrega> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  return almacen.transaccion<ResultadoEntrega>(async (tx) => {
    const prestamo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, id);
    if (prestamo?.estado !== "reservado") return { ok: false, motivo: "no-reservado" };
    const entrada = await leerEntrada(tx, prestamo.historialId);
    const entregado: PrestamoActivo = { ...prestamo, estado: "prestado" };
    tx.guardar(PRESTAMOS_ACTIVOS, id, entregado);
    cambiarEstadoEnHistorial(tx, prestamo.historialId, entrada, "prestado");
    return { ok: true, equipo: aEquipo(id, equipo.nombre, entregado) };
  });
}

/**
 * Apunta la devolución de un equipo prestado: se borra su préstamo activo y vuelve a estar disponible, sin persona ni fecha
 * (HU-MOS-02), y su entrada del historial pasa a devuelto. Se comprueba dentro de la transacción que sigue prestado, para que
 * no se apunte dos veces.
 */
export async function devolverEquipo(almacen: Almacen, id: string): Promise<ResultadoDevolucion> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  return almacen.transaccion<ResultadoDevolucion>(async (tx) => {
    const prestamo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, id);
    if (prestamo?.estado !== "prestado") return { ok: false, motivo: "no-prestado" };
    const entrada = await leerEntrada(tx, prestamo.historialId);
    tx.borrar(PRESTAMOS_ACTIVOS, id);
    cambiarEstadoEnHistorial(tx, prestamo.historialId, entrada, "devuelto");
    return { ok: true, equipo: aEquipo(id, equipo.nombre) };
  });
}

/**
 * El historial de un equipo: sus préstamos, del más reciente al más antiguo, con persona, devolución y estado (HU-SEG-02).
 * Lee toda la colección del historial y filtra por equipo.
 */
export async function historialDeEquipo(almacen: Almacen, id: string): Promise<ResultadoHistorial> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) return { ok: false, motivo: "no-existe" };
  const entradas = (await almacen.listar<EntradaDelHistorial>(HISTORIAL))
    .filter((entrada) => entrada.equipoId === id)
    .sort((a, b) => b.alta - a.alta)
    .map(({ persona, devolucion, estado }): EntradaHistorial => ({ persona, devolucion, estado }));
  return { ok: true, entradas };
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
