// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero, solo index.ts.
import { randomUUID } from "node:crypto";
import { cuentasDeLista } from "../../lib/auth.js";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type NuevaSolicitud = components["schemas"]["NuevaSolicitud"];
export type NuevoPrestamo = components["schemas"]["NuevoPrestamo"];
export type EntradaDeHistorial = components["schemas"]["EntradaDeHistorial"];

/** Colecciones del contexto, con su id delante (spec/contextos/prestamos/contexto.md). */
export const ESTADOS = "prestamos_estadosDeEquipo";
export const PRESTAMOS = "prestamos_prestamos";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const FALTA_LA_FECHA = "Falta la fecha de devolución";
export const FECHA_NO_VALIDA = "La fecha de devolución no es válida";
export const FECHA_PASADA = "La fecha de devolución ya ha pasado";
export const NO_RESERVADO = "El equipo no está reservado";
export const FALTAN_PERSONA_O_FECHA = "Faltan la persona o la fecha de devolución";
export const NO_PRESTADO = "El equipo no está prestado";

/** Un error de una operación de préstamos con su código HTTP y el mensaje que ve la persona. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** Si el correo es de una cuenta de IT: está en la lista CORREOS_IT, separada por comas, sin distinguir mayúsculas. */
export function esCuentaDeIT(email: string, correosIT: string | undefined): boolean {
  return cuentasDeLista(correosIT).has(email.trim().toLowerCase());
}

/** La fecha de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** El estado de un equipo como se guarda: uno por equipo, con el id del equipo como id del documento. */
export interface EstadoDeEquipo {
  estado: Equipo["estado"];
  persona?: string;
  devolucion?: string;
  prestamoId?: string;
}

/**
 * Los equipos del inventario con su estado. Un equipo sin estado guardado está disponible; si está reservado o prestado,
 * lleva la persona y la fecha de devolución.
 */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const equipos = await listarEquipos(almacen);
  const estados = await Promise.all(equipos.map((e) => almacen.obtener<EstadoDeEquipo>(ESTADOS, e.id)));
  return equipos.map(({ id, nombre }, i) => {
    const estado = estados[i];
    if (!estado || estado.estado === "disponible") return { id, nombre, estado: "disponible" };
    return {
      id,
      nombre,
      estado: estado.estado,
      ...(estado.persona !== undefined ? { persona: estado.persona } : {}),
      ...(estado.devolucion !== undefined ? { devolucion: estado.devolucion } : {}),
    };
  });
}

/** Un préstamo como se guarda, para el historial: reservado, prestado o devuelto. */
export interface Prestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

/** Si el texto es una fecha AAAA-MM-DD que existe en el calendario («2026-02-30» no). */
export function esFechaValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const [anio, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  const fechaUTC = new Date(Date.UTC(anio, mes - 1, dia));
  return fechaUTC.getUTCFullYear() === anio && fechaUTC.getUTCMonth() === mes - 1 && fechaUTC.getUTCDate() === dia;
}

/**
 * La fecha de devolución de una solicitud: tiene que venir, ser una fecha AAAA-MM-DD que existe y no ser anterior a hoy
 * en Madrid. Si no, lanza el error 400 con su mensaje.
 */
export function fechaDeDevolucion(cuerpo: unknown, hoy: string): string {
  const devolucion: unknown = typeof cuerpo === "object" && cuerpo !== null ? (cuerpo as Record<keyof NuevaSolicitud, unknown>).devolucion : undefined;
  if (devolucion === undefined || devolucion === null || (typeof devolucion === "string" && devolucion.trim() === "")) {
    throw new ErrorDePrestamos(400, FALTA_LA_FECHA);
  }
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  if (devolucion < hoy) throw new ErrorDePrestamos(400, FECHA_PASADA);
  return devolucion;
}

/** Un id de equipo que puede ser el de un documento: sin barras ni vacío. Los demás no existen. */
const esIdDeEquipo = (id: string) => id !== "" && id !== "." && id !== ".." && !id.includes("/");

/**
 * Pide un equipo disponible (HU-PRE-01): queda reservado a nombre de la persona, con su fecha de devolución. Lee el
 * equipo y su estado y escribe el estado y el préstamo en una transacción, así que con dos solicitudes a la vez solo
 * una sale bien (ADR 0002).
 */
export async function solicitarEquipo(almacen: Almacen, equipoId: string, persona: string, cuerpo: unknown, hoy: string): Promise<Equipo> {
  const devolucion = fechaDeDevolucion(cuerpo, hoy);
  if (!esIdDeEquipo(equipoId)) throw new ErrorDePrestamos(404, NO_EXISTE);
  return almacen.transaccion<Equipo>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const estado = await tx.obtener<EstadoDeEquipo>(ESTADOS, equipoId);
    if (estado && estado.estado !== "disponible") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const prestamo: Prestamo = { id: randomUUID(), equipoId, persona, devolucion, estado: "reservado", creado: new Date().toISOString() };
    tx.guardar(ESTADOS, equipoId, { estado: "reservado", persona, devolucion, prestamoId: prestamo.id } satisfies EstadoDeEquipo);
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion };
  });
}

/**
 * Entrega un equipo reservado (HU-PRE-02): pasa a prestado con la persona y la fecha de devolución de la solicitud, y su
 * préstamo también. Lee el equipo, su estado y su préstamo antes de escribir, en una transacción (ADR 0002).
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<Equipo> {
  if (!esIdDeEquipo(equipoId)) throw new ErrorDePrestamos(404, NO_EXISTE);
  return almacen.transaccion<Equipo>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const estado = await tx.obtener<EstadoDeEquipo>(ESTADOS, equipoId);
    if (estado?.estado !== "reservado" || estado.persona === undefined || estado.devolucion === undefined) {
      throw new ErrorDePrestamos(409, NO_RESERVADO);
    }
    const { persona, devolucion, prestamoId } = estado;
    const prestamo = prestamoId !== undefined ? await tx.obtener<Prestamo>(PRESTAMOS, prestamoId) : undefined;
    tx.guardar(ESTADOS, equipoId, { ...estado, estado: "prestado" } satisfies EstadoDeEquipo);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" } satisfies Prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
  });
}

const vacio = (valor: unknown) => valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "");

/**
 * La persona y la fecha de devolución de un préstamo en el mostrador: tienen que venir las dos y la fecha ser una
 * AAAA-MM-DD que existe. Puede ser anterior a hoy, porque IT a veces apunta los préstamos con retraso. Si no, lanza el
 * error 400 con su mensaje.
 */
export function datosDelPrestamo(cuerpo: unknown): { persona: string; devolucion: string } {
  const datos: Partial<Record<keyof NuevoPrestamo, unknown>> = typeof cuerpo === "object" && cuerpo !== null ? cuerpo : {};
  const { persona, devolucion } = datos;
  if (vacio(persona) || vacio(devolucion) || typeof persona !== "string") throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_FECHA);
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, FECHA_NO_VALIDA);
  return { persona: persona.trim(), devolucion };
}

/**
 * Presta en el mostrador un equipo disponible (HU-PRE-03): queda prestado a la persona que indica IT, con su fecha de
 * devolución. Lee el equipo y su estado y escribe el estado y el préstamo en una transacción, así que con una solicitud y
 * un préstamo a la vez solo uno sale bien (ADR 0002).
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, cuerpo: unknown): Promise<Equipo> {
  const { persona, devolucion } = datosDelPrestamo(cuerpo);
  if (!esIdDeEquipo(equipoId)) throw new ErrorDePrestamos(404, NO_EXISTE);
  return almacen.transaccion<Equipo>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const estado = await tx.obtener<EstadoDeEquipo>(ESTADOS, equipoId);
    if (estado && estado.estado !== "disponible") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const prestamo: Prestamo = { id: randomUUID(), equipoId, persona, devolucion, estado: "prestado", creado: new Date().toISOString() };
    tx.guardar(ESTADOS, equipoId, { estado: "prestado", persona, devolucion, prestamoId: prestamo.id } satisfies EstadoDeEquipo);
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
  });
}

/**
 * Apunta la devolución de un equipo prestado (HU-PRE-04): vuelve a estar disponible, sin persona ni fecha de devolución,
 * y su préstamo queda devuelto para el historial. Lee el equipo, su estado y su préstamo antes de escribir, en una
 * transacción (ADR 0002).
 */
export async function registrarDevolucion(almacen: Almacen, equipoId: string): Promise<Equipo> {
  if (!esIdDeEquipo(equipoId)) throw new ErrorDePrestamos(404, NO_EXISTE);
  return almacen.transaccion<Equipo>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const estado = await tx.obtener<EstadoDeEquipo>(ESTADOS, equipoId);
    if (estado?.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    const prestamo = estado.prestamoId !== undefined ? await tx.obtener<Prestamo>(PRESTAMOS, estado.prestamoId) : undefined;
    tx.guardar(ESTADOS, equipoId, { estado: "disponible" } satisfies EstadoDeEquipo);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" } satisfies Prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  });
}

/**
 * Los préstamos vencidos: equipos prestados con la fecha de devolución anterior a hoy, del más antiguo al más reciente.
 * Los reservados no vencen.
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const equipos = await listarEquiposConEstado(almacen);
  const vencidos: Vencido[] = [];
  for (const { id, nombre, estado, persona, devolucion } of equipos) {
    if (estado === "prestado" && persona !== undefined && devolucion !== undefined && devolucion < hoy) {
      vencidos.push({ id, nombre, persona, devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * El historial de un equipo (HU-CON-02): sus préstamos del más reciente al más antiguo, con la persona, la fecha de
 * devolución y el estado. Si dos se crearon en el mismo momento, va antes el activo (reservado o prestado), que un
 * equipo solo tiene uno y es siempre el último. Un equipo que no existe da 404 «No existe el equipo».
 */
export async function obtenerHistorial(almacen: Almacen, equipoId: string): Promise<EntradaDeHistorial[]> {
  if (!esIdDeEquipo(equipoId)) throw new ErrorDePrestamos(404, NO_EXISTE);
  if (!(await obtenerEquipo(almacen, equipoId))) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamos = (await almacen.listar<Prestamo>(PRESTAMOS)).filter((p) => p.equipoId === equipoId);
  const activo = (p: Prestamo) => (p.estado === "devuelto" ? 0 : 1);
  return prestamos
    .sort((a, b) => b.creado.localeCompare(a.creado) || activo(b) - activo(a))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}
