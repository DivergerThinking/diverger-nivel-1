// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero, solo su index.ts.
import { randomUUID } from "node:crypto";
import { listarEquipos as listarEquiposDelInventario, obtenerEquipo } from "../equipos/index.js";
import { cuentasDeLista } from "../../lib/auth.js";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type EstadoDelEquipo = Equipo["estado"];
export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];

/** El reloj que reciben las reglas de fecha, para que los tests no dependan del día. */
export type Reloj = () => Date;

/**
 * El Estado del equipo guardado (spec/contextos/prestamos/contexto.md): uno por equipo, con id el del equipo. Un equipo
 * sin estado guardado está disponible.
 */
export interface DocumentoEstadoEquipo {
  equipoId: string;
  estado: EstadoDelEquipo;
  persona?: string;
  devolucion?: string;
  prestamoId?: string;
}

/** Un Préstamo guardado (spec/contextos/prestamos/contexto.md), con el momento en que empezó para ordenar el Historial. */
export interface DocumentoPrestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  inicio: string;
}

/** Colecciones del contexto (spec/contextos/prestamos/contexto.md). */
export const ESTADOS = "estadosEquipo";
export const PRESTAMOS = "prestamos";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTA_FECHA = "Falta la fecha de devolución";
export const FECHA_NO_VALIDA = "La fecha de devolución no es válida";
export const FECHA_PASADA = "La fecha de devolución ya ha pasado";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const NO_RESERVADO = "El equipo no está reservado";
export const FALTAN_PERSONA_O_FECHA = "Faltan la persona o la fecha de devolución";
export const NO_PRESTADO = "El equipo no está prestado";
export const SOLO_QUIEN_RESERVO = "Solo puede anular la reserva quien la hizo";

/** Un error de una operación del contexto, con el código y el mensaje que responde la API. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** Si el texto es una fecha AAAA-MM-DD de un día que existe (2026-02-30 no existe). */
export function esFechaValida(fecha: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const dato = new Date(Date.UTC(anio, mes - 1, dia));
  return dato.getUTCFullYear() === anio && dato.getUTCMonth() === mes - 1 && dato.getUTCDate() === dia;
}

/**
 * Si el correo es de una Cuenta de IT: está en la lista CORREOS_IT, separada por comas, sin distinguir mayúsculas ni
 * espacios alrededor.
 */
export function esCuentaDeIt(email: string | undefined, correosIt: string | undefined): boolean {
  return Boolean(email) && cuentasDeLista(correosIt).has((email ?? "").trim().toLowerCase());
}

/** El día de ese momento en Madrid, como AAAA-MM-DD. */
export function diaEnMadrid(momento: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(momento);
}

/** El equipo como lo responde la API: con persona y devolución solo si está reservado o prestado. */
function equipoConEstado(id: string, nombre: string, guardado: DocumentoEstadoEquipo | undefined): Equipo {
  if (!guardado || guardado.estado === "disponible") return { id, nombre, estado: "disponible" };
  const equipo: Equipo = { id, nombre, estado: guardado.estado };
  if (guardado.persona !== undefined) equipo.persona = guardado.persona;
  if (guardado.devolucion !== undefined) equipo.devolucion = guardado.devolucion;
  return equipo;
}

/** Todos los equipos del inventario con su estado, ordenados por nombre. */
export async function listarEquiposConEstado(almacen: Pick<Almacen, "listar">): Promise<Equipo[]> {
  const [equipos, estados] = await Promise.all([
    listarEquiposDelInventario(almacen),
    almacen.listar<DocumentoEstadoEquipo>(ESTADOS),
  ]);
  const porEquipo = new Map(estados.map((e) => [e.equipoId, e]));
  return equipos
    .map(({ id, nombre }) => equipoConEstado(id, nombre, porEquipo.get(id)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * Los Préstamos vencidos: los equipos prestados con fecha de devolución anterior a hoy en Madrid, del más antiguo al más
 * reciente.
 */
export async function listarVencidos(almacen: Pick<Almacen, "listar">, reloj: Reloj): Promise<Vencido[]> {
  const hoy = diaEnMadrid(reloj());
  const vencidos: Vencido[] = [];
  for (const equipo of await listarEquiposConEstado(almacen)) {
    if (equipo.estado === "prestado" && equipo.persona !== undefined && equipo.devolucion !== undefined && equipo.devolucion < hoy) {
      vencidos.push({ id: equipo.id, nombre: equipo.nombre, persona: equipo.persona, devolucion: equipo.devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * El Historial de un equipo: sus Préstamos, del más reciente al más antiguo, con la persona, la devolución y el estado.
 * Lanza el 404 «No existe el equipo» si el equipo no está en el inventario. Con el mismo inicio, el préstamo en curso va
 * antes que los devueltos.
 */
export async function obtenerHistorial(almacen: Pick<Almacen, "obtener" | "listar">, equipoId: string): Promise<EntradaHistorial[]> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamos = (await almacen.listar<DocumentoPrestamo>(PRESTAMOS)).filter((p) => p.equipoId === equipoId);
  const enCurso = (p: DocumentoPrestamo) => (p.estado === "devuelto" ? 1 : 0);
  return prestamos
    .sort((a, b) => b.inicio.localeCompare(a.inicio) || enCurso(a) - enCurso(b))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}

/**
 * La fecha de devolución de una Solicitud: tiene que llegar, ser AAAA-MM-DD de un día que existe y no ser anterior a
 * hoy en Madrid. Lanza el 400 con el mensaje de la API.
 */
export function validarDevolucionDeSolicitud(devolucion: unknown, reloj: Reloj): string {
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTA_FECHA);
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  if (devolucion < diaEnMadrid(reloj())) throw new ErrorDePrestamos(400, FECHA_PASADA);
  return devolucion;
}

/**
 * Una Solicitud: deja el equipo reservado a nombre de quien lo pide hasta la fecha de devolución y abre su Préstamo.
 * El estado del equipo se lee y se escribe en una sola transacción, así que con dos solicitudes a la vez solo una lo
 * reserva y la otra recibe 409 «El equipo no está disponible» (ADR 0002).
 */
export async function pedirEquipo(almacen: Almacen, equipoId: string, persona: string, devolucion: unknown, reloj: Reloj): Promise<Equipo> {
  const fecha = validarDevolucionDeSolicitud(devolucion, reloj);
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const guardado = await tx.obtener<DocumentoEstadoEquipo>(ESTADOS, equipoId);
    if (guardado && guardado.estado !== "disponible") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const prestamo: DocumentoPrestamo = { id: randomUUID(), equipoId, persona, devolucion: fecha, estado: "reservado", inicio: reloj().toISOString() };
    const estado: DocumentoEstadoEquipo = { equipoId, estado: "reservado", persona, devolucion: fecha, prestamoId: prestamo.id };
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
    tx.guardar(ESTADOS, equipoId, estado);
    return equipoConEstado(equipo.id, equipo.nombre, estado);
  });
}

/**
 * La persona y la fecha de devolución de un Préstamo en el mostrador: las dos tienen que llegar y la fecha tiene que ser
 * AAAA-MM-DD de un día que existe. IT puede poner una fecha anterior a hoy. Lanza el 400 con el mensaje de la API.
 */
export function validarPrestamoEnMostrador(persona: unknown, devolucion: unknown): { persona: string; devolucion: string } {
  const nombre = typeof persona === "string" ? persona.trim() : "";
  if (nombre === "" || devolucion === undefined || devolucion === null || devolucion === "") {
    throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_FECHA);
  }
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  return { persona: nombre, devolucion };
}

/**
 * Un Préstamo en el mostrador: IT deja un equipo disponible prestado a una persona hasta la fecha de devolución y abre
 * su Préstamo. El estado del equipo se lee y se escribe en una sola transacción, así que con dos préstamos, o un
 * préstamo y una solicitud, a la vez solo uno se queda el equipo y el otro recibe 409 «El equipo no está disponible»
 * (ADR 0002).
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, persona: unknown, devolucion: unknown, reloj: Reloj): Promise<Equipo> {
  const datos = validarPrestamoEnMostrador(persona, devolucion);
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const guardado = await tx.obtener<DocumentoEstadoEquipo>(ESTADOS, equipoId);
    if (guardado && guardado.estado !== "disponible") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const prestamo: DocumentoPrestamo = { id: randomUUID(), equipoId, ...datos, estado: "prestado", inicio: reloj().toISOString() };
    const estado: DocumentoEstadoEquipo = { equipoId, estado: "prestado", ...datos, prestamoId: prestamo.id };
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
    tx.guardar(ESTADOS, equipoId, estado);
    return equipoConEstado(equipo.id, equipo.nombre, estado);
  });
}

/**
 * Una entrega: el equipo reservado pasa a prestado con la misma persona y fecha de devolución, y su Préstamo también.
 * El estado se lee y se escribe en una sola transacción, así que un equipo no se entrega si ya no está reservado.
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<Equipo> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const guardado = await tx.obtener<DocumentoEstadoEquipo>(ESTADOS, equipoId);
    if (guardado?.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    const estado: DocumentoEstadoEquipo = { ...guardado, estado: "prestado" };
    if (guardado.prestamoId !== undefined) {
      const prestamo = await tx.obtener<DocumentoPrestamo>(PRESTAMOS, guardado.prestamoId);
      if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" });
    }
    tx.guardar(ESTADOS, equipoId, estado);
    return equipoConEstado(equipo.id, equipo.nombre, estado);
  });
}

/**
 * Una Anulación: el equipo reservado vuelve a disponible, sin persona ni fecha de devolución, y se borra su Préstamo para
 * que la reserva anulada no salga en el Historial (ADR 0004). Solo la anula la persona que la hizo, comparando los correos
 * sin distinguir mayúsculas; cualquier otra, también IT, recibe 403. El estado se lee y se escribe en una sola
 * transacción, así que con una anulación y una entrega a la vez solo sale bien una y la otra recibe 409 (ADR 0002).
 */
export async function anularReserva(almacen: Almacen, equipoId: string, persona: string): Promise<Equipo> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const guardado = await tx.obtener<DocumentoEstadoEquipo>(ESTADOS, equipoId);
    if (guardado?.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    if ((guardado.persona ?? "").trim().toLowerCase() !== persona.trim().toLowerCase()) throw new ErrorDePrestamos(403, SOLO_QUIEN_RESERVO);
    if (guardado.prestamoId !== undefined) tx.borrar(PRESTAMOS, guardado.prestamoId);
    const estado: DocumentoEstadoEquipo = { equipoId, estado: "disponible" };
    tx.guardar(ESTADOS, equipoId, estado);
    return equipoConEstado(equipo.id, equipo.nombre, estado);
  });
}

/**
 * Una devolución: el equipo prestado vuelve a disponible, sin persona ni fecha de devolución, y su Préstamo queda
 * devuelto para el Historial. El estado se lee y se escribe en una sola transacción, así que solo se devuelve un equipo
 * que sigue prestado.
 */
export async function devolverEquipo(almacen: Almacen, equipoId: string): Promise<Equipo> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const guardado = await tx.obtener<DocumentoEstadoEquipo>(ESTADOS, equipoId);
    if (guardado?.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    if (guardado.prestamoId !== undefined) {
      const prestamo = await tx.obtener<DocumentoPrestamo>(PRESTAMOS, guardado.prestamoId);
      if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" });
    }
    const estado: DocumentoEstadoEquipo = { equipoId, estado: "disponible" };
    tx.guardar(ESTADOS, equipoId, estado);
    return equipoConEstado(equipo.id, equipo.nombre, estado);
  });
}
