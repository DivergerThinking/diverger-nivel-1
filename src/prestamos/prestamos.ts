// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type PrestamoHistorial = components["schemas"]["PrestamoHistorial"];

/** Un préstamo, desde que se reserva o se presta hasta que se devuelve (contexto.md, «Modelo»). */
export interface DocumentoPrestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creadoEn: string;
}

/** Un documento por préstamo, con su id. */
export const PRESTAMOS = "prestamos_prestamos";

export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const FALTA_DEVOLUCION = "Falta la fecha de devolución";
export const DEVOLUCION_NO_VALIDA = "La fecha de devolución no es válida";
export const DEVOLUCION_PASADA = "La fecha de devolución ya ha pasado";
export const NO_RESERVADO = "El equipo no está reservado";
export const FALTAN_PERSONA_O_DEVOLUCION = "Faltan la persona o la fecha de devolución";
export const NO_PRESTADO = "El equipo no está prestado";

/** Un error de una operación con el código HTTP y el mensaje del contrato. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: 400 | 404 | 409,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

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

/** Si el texto es una fecha AAAA-MM-DD que existe en el calendario (no, por ejemplo, 2026-02-30). */
export function esFechaValida(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/**
 * La fecha de devolución de una solicitud: tiene que venir, existir y no ser anterior a hoy (AAAA-MM-DD en Madrid).
 * Lanza ErrorDePrestamos 400 con el mensaje del contrato.
 */
export function devolucionDeSolicitud(cuerpo: unknown, hoy: string): string {
  const devolucion = cuerpo && typeof cuerpo === "object" ? (cuerpo as { devolucion?: unknown }).devolucion : undefined;
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTA_DEVOLUCION);
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  if (devolucion < hoy) throw new ErrorDePrestamos(400, DEVOLUCION_PASADA);
  return devolucion;
}

/**
 * Reserva un equipo disponible a nombre de quien lo pide (HU-PRE-01). La comprobación de que está disponible y la
 * reserva van en una transacción sobre el estado del equipo: de dos solicitudes a la vez, una sale bien y la otra
 * recibe 409 (ADR 0002). Lanza ErrorDePrestamos con el código y el mensaje del contrato.
 */
export async function solicitarEquipo(
  almacen: Almacen,
  equipoId: string,
  persona: string,
  cuerpo: unknown,
  hoy: string,
): Promise<EquipoConEstado> {
  const devolucion = devolucionDeSolicitud(cuerpo, hoy);
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamoId = randomUUID();
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener<DocumentoEstado>(ESTADOS, equipoId)) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    tx.guardar(ESTADOS, equipoId, { equipoId, estado: "reservado", persona, devolucion, prestamoId } satisfies DocumentoEstado);
    tx.guardar(PRESTAMOS, prestamoId, {
      id: prestamoId,
      equipoId,
      persona,
      devolucion,
      estado: "reservado",
      creadoEn: new Date().toISOString(),
    } satisfies DocumentoPrestamo);
  });
  return { id: equipoId, nombre: equipo.nombre, estado: "reservado", persona, devolucion };
}

/**
 * Entrega a su solicitante un equipo reservado, que pasa a prestado con la misma persona y devolución (HU-PRE-02). La
 * comprobación de que está reservado y el cambio van en una transacción sobre el estado del equipo: de dos entregas a
 * la vez, una sale bien y la otra recibe 409. Lanza ErrorDePrestamos con el código y el mensaje del contrato.
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const estado = await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipoId);
    if (actual?.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    const prestamo = await tx.obtener<DocumentoPrestamo>(PRESTAMOS, actual.prestamoId);
    const prestado: DocumentoEstado = { ...actual, estado: "prestado" };
    tx.guardar(ESTADOS, equipoId, prestado);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" } satisfies DocumentoPrestamo);
    return prestado;
  });
  return { id: equipoId, nombre: equipo.nombre, estado: "prestado", persona: estado.persona, devolucion: estado.devolucion };
}

/**
 * La persona y la fecha de devolución de un préstamo en el mostrador: tienen que venir las dos y la fecha tiene que
 * existir, aunque sea anterior a hoy, porque IT a veces apunta los préstamos con retraso (HU-PRE-03). Lanza
 * ErrorDePrestamos 400 con el mensaje del contrato.
 */
export function datosDePrestamo(cuerpo: unknown): { persona: string; devolucion: string } {
  const { persona, devolucion } = cuerpo && typeof cuerpo === "object" ? (cuerpo as { persona?: unknown; devolucion?: unknown }) : {};
  const falta = (valor: unknown) => valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "");
  if (falta(persona) || falta(devolucion)) throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_DEVOLUCION);
  if (typeof persona !== "string") throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_DEVOLUCION);
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  return { persona: persona.trim(), devolucion };
}

/**
 * Presta en el mostrador un equipo disponible a la persona que dice IT (HU-PRE-03). La comprobación de que está
 * disponible y el préstamo van en una transacción sobre el estado del equipo: de un préstamo y una solicitud a la vez,
 * uno sale bien y el otro recibe 409 (ADR 0002). Lanza ErrorDePrestamos con el código y el mensaje del contrato.
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, cuerpo: unknown): Promise<EquipoConEstado> {
  const { persona, devolucion } = datosDePrestamo(cuerpo);
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamoId = randomUUID();
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener<DocumentoEstado>(ESTADOS, equipoId)) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    tx.guardar(ESTADOS, equipoId, { equipoId, estado: "prestado", persona, devolucion, prestamoId } satisfies DocumentoEstado);
    tx.guardar(PRESTAMOS, prestamoId, {
      id: prestamoId,
      equipoId,
      persona,
      devolucion,
      estado: "prestado",
      creadoEn: new Date().toISOString(),
    } satisfies DocumentoPrestamo);
  });
  return { id: equipoId, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
}

/**
 * Apunta la devolución de un equipo prestado, que vuelve a disponible sin persona ni devolución, y su préstamo queda
 * devuelto (HU-PRE-04). La comprobación de que está prestado y el cambio van en una transacción sobre el estado del
 * equipo: de dos devoluciones a la vez, una sale bien y la otra recibe 409. Lanza ErrorDePrestamos con el código y el
 * mensaje del contrato.
 */
export async function registrarDevolucion(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipoId);
    if (actual?.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    const prestamo = await tx.obtener<DocumentoPrestamo>(PRESTAMOS, actual.prestamoId);
    // Sin documento de estado, el equipo está disponible (contexto.md, «Persistencia»).
    tx.borrar(ESTADOS, equipoId);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" } satisfies DocumentoPrestamo);
  });
  return { id: equipoId, nombre: equipo.nombre, estado: "disponible" };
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

/**
 * El historial de un equipo: sus préstamos, del más reciente al más antiguo, con la persona, la devolución y el estado
 * (HU-SEG-02). Un equipo solo tiene un préstamo sin devolver a la vez y es el último, así que, si dos préstamos se
 * crearon en el mismo instante, va primero el que no está devuelto. Lanza ErrorDePrestamos 404 si no existe el equipo.
 */
export async function verHistorial(almacen: Almacen, equipoId: string): Promise<PrestamoHistorial[]> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
  const devuelto = (p: DocumentoPrestamo) => (p.estado === "devuelto" ? 1 : 0);
  return prestamos
    .filter((p) => p.equipoId === equipoId)
    .sort((a, b) => b.creadoEn.localeCompare(a.creadoEn) || devuelto(a) - devuelto(b))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}
