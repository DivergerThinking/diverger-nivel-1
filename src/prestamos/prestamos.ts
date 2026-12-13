// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];
type Solicitud = components["schemas"]["Solicitud"];
type PrestamoMostrador = components["schemas"]["PrestamoMostrador"];

/** Un error de una operación del contexto, con el código y el mensaje exacto de la API fijada. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

export const FALTA_FECHA = "Falta la fecha de devolución";
export const FECHA_NO_VALIDA = "La fecha de devolución no es válida";
export const FECHA_PASADA = "La fecha de devolución ya ha pasado";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const NO_RESERVADO = "El equipo no está reservado";
export const FALTAN_PERSONA_O_FECHA = "Faltan la persona o la fecha de devolución";
export const NO_PRESTADO = "El equipo no está prestado";

/** Un préstamo, desde la solicitud o el préstamo en el mostrador, para el historial del equipo. */
export interface DocumentoPrestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

/** Un documento por préstamo, con la fecha de creación para ordenar el historial. */
export const PRESTAMOS = "prestamos_prestamos";

/** El estado actual de un equipo reservado o prestado. Sin documento, el equipo está disponible. */
export interface DocumentoEstado {
  equipoId: string;
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  prestamoActivo: string;
}

/** Un documento por equipo (id = id del equipo), con su préstamo activo (ADR 0003). */
export const ESTADOS = "prestamos_estadosEquipo";

/** Todos los equipos del inventario con su estado; la persona y la devolución solo si está reservado o prestado. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const porEquipo = new Map(estados.map((estado) => [estado.equipoId, estado]));
  return equipos.map(({ id, nombre }): EquipoConEstado => {
    const actual = porEquipo.get(id);
    if (!actual) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: actual.estado, persona: actual.persona, devolucion: actual.devolucion };
  });
}

/** El día de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ahora);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

/** Si el texto es una fecha AAAA-MM-DD que existe (no vale el 2026-02-30). */
export function esFechaReal(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** La fecha de devolución de una solicitud: tiene que estar, existir y no ser anterior a hoy. */
export function fechaDeSolicitud(cuerpo: unknown, hoy: string): string {
  const devolucion = cuerpo !== null && typeof cuerpo === "object" ? (cuerpo as Partial<Record<keyof Solicitud, unknown>>).devolucion : undefined;
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTA_FECHA);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  // Las dos son AAAA-MM-DD, así que se comparan como texto.
  if (devolucion < hoy) throw new ErrorDePrestamos(400, FECHA_PASADA);
  return devolucion;
}

/**
 * Pide un equipo disponible: queda reservado a nombre de la persona hasta que IT lo entrega. Lee y escribe el estado del
 * equipo y el préstamo en la misma transacción, así que de dos peticiones a la vez solo sale bien una (ADR 0003).
 */
export async function solicitarEquipo(almacen: Almacen, equipoId: string, persona: string, cuerpo: unknown, hoy: string): Promise<EquipoConEstado> {
  const devolucion = fechaDeSolicitud(cuerpo, hoy);
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamo: DocumentoPrestamo = {
    id: randomUUID(),
    equipoId: equipo.id,
    persona,
    devolucion,
    estado: "reservado",
    creado: new Date().toISOString(),
  };
  await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (actual) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    tx.guardar(ESTADOS, equipo.id, {
      equipoId: equipo.id,
      estado: "reservado",
      persona,
      devolucion,
      prestamoActivo: prestamo.id,
    } satisfies DocumentoEstado);
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
  });
  return { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion };
}

/**
 * IT entrega un equipo reservado: pasa a prestado con la misma persona y devolución de la solicitud, y el préstamo del
 * historial también. Lee y escribe el estado y el préstamo en la misma transacción (ADR 0003).
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const entregado = await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (actual?.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    const prestamo = await tx.obtener<DocumentoPrestamo>(PRESTAMOS, actual.prestamoActivo);
    const nuevo: DocumentoEstado = { ...actual, estado: "prestado" };
    tx.guardar(ESTADOS, equipo.id, nuevo);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" } satisfies DocumentoPrestamo);
    return nuevo;
  });
  return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: entregado.persona, devolucion: entregado.devolucion };
}

/**
 * La persona y la fecha de devolución de un préstamo en el mostrador: las dos tienen que estar y la fecha existir. A
 * diferencia de la solicitud, la fecha puede ser anterior a hoy, porque IT puede apuntar un préstamo con retraso.
 */
export function datosDePrestamo(cuerpo: unknown): { persona: string; devolucion: string } {
  const datos = cuerpo !== null && typeof cuerpo === "object" ? (cuerpo as Partial<Record<keyof PrestamoMostrador, unknown>>) : {};
  const persona = typeof datos.persona === "string" ? datos.persona.trim() : "";
  const { devolucion } = datos;
  if (persona === "" || devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_FECHA);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  return { persona, devolucion };
}

/**
 * IT presta en el mostrador un equipo disponible: pasa directamente a prestado a nombre de la persona, y el préstamo queda
 * en el historial. Lee y escribe el estado del equipo y el préstamo en la misma transacción, así que un equipo no se presta
 * ni se reserva dos veces a la vez (ADR 0003).
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, cuerpo: unknown): Promise<EquipoConEstado> {
  const { persona, devolucion } = datosDePrestamo(cuerpo);
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamo: DocumentoPrestamo = {
    id: randomUUID(),
    equipoId: equipo.id,
    persona,
    devolucion,
    estado: "prestado",
    creado: new Date().toISOString(),
  };
  await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (actual) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    tx.guardar(ESTADOS, equipo.id, {
      equipoId: equipo.id,
      estado: "prestado",
      persona,
      devolucion,
      prestamoActivo: prestamo.id,
    } satisfies DocumentoEstado);
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
  });
  return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
}

/**
 * IT apunta la devolución de un equipo prestado: vuelve a estar disponible, sin persona ni devolución, y el préstamo queda
 * como devuelto en el historial. Lee y escribe el estado y el préstamo en la misma transacción (ADR 0003).
 */
export async function devolverEquipo(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (actual?.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    const prestamo = await tx.obtener<DocumentoPrestamo>(PRESTAMOS, actual.prestamoActivo);
    tx.borrar(ESTADOS, equipo.id);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" } satisfies DocumentoPrestamo);
  });
  return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
}

/**
 * Los préstamos de un equipo, del más reciente al más antiguo, con la persona, la devolución y el estado. El préstamo
 * activo (reservado o prestado) va siempre primero: es el último, aunque dos préstamos se creen en el mismo milisegundo.
 */
export async function obtenerHistorial(almacen: Almacen, equipoId: string): Promise<EntradaHistorial[]> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
  const activo = (prestamo: DocumentoPrestamo) => (prestamo.estado === "devuelto" ? 0 : 1);
  return prestamos
    .filter((prestamo) => prestamo.equipoId === equipo.id)
    .sort((a, b) => activo(b) - activo(a) || b.creado.localeCompare(a.creado))
    .map(({ persona, devolucion, estado }): EntradaHistorial => ({ persona, devolucion, estado }));
}

/** Los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente. */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const nombres = new Map(equipos.map(({ id, nombre }) => [id, nombre]));
  return estados
    .filter((estado) => estado.estado === "prestado" && estado.devolucion < hoy && nombres.has(estado.equipoId))
    .map(({ equipoId, persona, devolucion }): Vencido => ({ id: equipoId, nombre: nombres.get(equipoId) ?? "", persona, devolucion }))
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre));
}
