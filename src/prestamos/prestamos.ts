// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarDatosDeEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];

/** El préstamo activo de un equipo: uno como mucho por equipo, con el id del equipo (ADR 0001). */
export interface PrestamoActivo {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
  /** El préstamo del historial que corresponde a este préstamo activo. */
  prestamoId?: string;
}

/** Un préstamo del historial: uno por cada reserva o préstamo, con la fecha y hora en que empezó. */
export interface Prestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  inicio: string;
}

// Colecciones del contexto, con su id delante (lib/datos.ts).
export const PRESTAMOS_ACTIVOS = "prestamos_prestamosActivos";
export const PRESTAMOS = "prestamos_prestamos";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTA_DEVOLUCION = "Falta la fecha de devolución";
export const DEVOLUCION_NO_VALIDA = "La fecha de devolución no es válida";
export const DEVOLUCION_PASADA = "La fecha de devolución ya ha pasado";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const NO_RESERVADO = "El equipo no está reservado";
export const FALTAN_PERSONA_O_DEVOLUCION = "Faltan la persona o la fecha de devolución";
export const NO_PRESTADO = "El equipo no está prestado";

/** Un error del contexto con el código HTTP y el mensaje que da la API. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** Si el texto es una fecha que existe, en formato AAAA-MM-DD (2026-02-30 no lo es). */
export function esFechaValida(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** La fecha de hoy en Madrid, AAAA-MM-DD, para el instante dado (por defecto, ahora). */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/**
 * Los equipos dados de alta con su estado: disponible si no tienen préstamo activo y, si lo tienen, el estado del
 * préstamo con su persona y su devolución.
 */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, activos] = await Promise.all([listarDatosDeEquipos(almacen), almacen.listar<PrestamoActivo>(PRESTAMOS_ACTIVOS)]);
  const activoDe = new Map(activos.map((a) => [a.equipoId, a]));
  return equipos.map(({ id, nombre }): Equipo => {
    const activo = activoDe.get(id);
    if (!activo) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: activo.estado, persona: activo.persona, devolucion: activo.devolucion };
  });
}

/**
 * Una persona pide un equipo disponible hasta la fecha de devolución (HU-PRE-01): queda reservado a su nombre. La fecha
 * es obligatoria, tiene que existir y no puede ser anterior a hoy (AAAA-MM-DD, en Madrid). El préstamo activo se crea en
 * una transacción solo si el equipo no tiene ya uno, así que dos peticiones a la vez no salen bien las dos (ADR 0001).
 */
export async function pedirEquipo(almacen: Almacen, equipoId: string, persona: string, fecha: unknown, hoy: string): Promise<Equipo> {
  if (fecha === undefined || fecha === null || fecha === "") throw new ErrorDePrestamos(400, FALTA_DEVOLUCION);
  if (typeof fecha !== "string" || !esFechaValida(fecha)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  if (fecha < hoy) throw new ErrorDePrestamos(400, DEVOLUCION_PASADA);
  const devolucion: string = fecha;
  const prestamoId = randomUUID();
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    if (await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipo.id)) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const activo: PrestamoActivo = { equipoId: equipo.id, persona, devolucion, estado: "reservado", prestamoId };
    const prestamo: Prestamo = { id: prestamoId, equipoId: equipo.id, persona, devolucion, estado: "reservado", inicio: new Date().toISOString() };
    tx.guardar(PRESTAMOS_ACTIVOS, equipo.id, activo);
    tx.guardar(PRESTAMOS, prestamoId, prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion };
  });
}

/**
 * IT entrega un equipo reservado (HU-PRE-02): pasa a prestado con la misma persona y fecha de devolución de la
 * solicitud. Se lee y se escribe en una transacción, así que no se entrega un equipo que otra petición acaba de cambiar.
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<Equipo> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const activo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipo.id);
    if (activo?.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    const prestamo = activo.prestamoId ? await tx.obtener<Prestamo>(PRESTAMOS, activo.prestamoId) : undefined;
    tx.guardar(PRESTAMOS_ACTIVOS, equipo.id, { ...activo, estado: "prestado" } satisfies PrestamoActivo);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" } satisfies Prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: activo.persona, devolucion: activo.devolucion };
  });
}

/**
 * IT presta en el mostrador un equipo disponible (HU-PRE-03): queda prestado a la persona hasta la fecha de devolución.
 * La persona y la fecha son obligatorias y la fecha tiene que existir (AAAA-MM-DD), pero puede ser anterior a hoy: IT
 * apunta a veces los préstamos con retraso, y uno así ya sale entre los vencidos. Como al pedir, el préstamo activo se
 * crea en una transacción solo si el equipo no tiene ya uno (ADR 0001).
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, persona: unknown, fecha: unknown): Promise<Equipo> {
  if (typeof persona !== "string" || persona.trim() === "" || fecha === undefined || fecha === null || fecha === "") {
    throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_DEVOLUCION);
  }
  if (typeof fecha !== "string" || !esFechaValida(fecha)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  const quien = persona.trim();
  const devolucion: string = fecha;
  const prestamoId = randomUUID();
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    if (await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipo.id)) throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const activo: PrestamoActivo = { equipoId: equipo.id, persona: quien, devolucion, estado: "prestado", prestamoId };
    const prestamo: Prestamo = { id: prestamoId, equipoId: equipo.id, persona: quien, devolucion, estado: "prestado", inicio: new Date().toISOString() };
    tx.guardar(PRESTAMOS_ACTIVOS, equipo.id, activo);
    tx.guardar(PRESTAMOS, prestamoId, prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: quien, devolucion };
  });
}

/**
 * IT apunta la devolución de un equipo prestado (HU-PRE-04): el equipo deja de tener préstamo activo y vuelve a estar
 * disponible, sin persona ni devolución, y su préstamo del historial queda devuelto. Se lee y se escribe en una
 * transacción, así que no se devuelve un equipo que otra petición acaba de cambiar (ADR 0001).
 */
export async function registrarDevolucion(almacen: Almacen, equipoId: string): Promise<Equipo> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const activo = await tx.obtener<PrestamoActivo>(PRESTAMOS_ACTIVOS, equipo.id);
    if (activo?.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    const prestamo = activo.prestamoId ? await tx.obtener<Prestamo>(PRESTAMOS, activo.prestamoId) : undefined;
    tx.borrar(PRESTAMOS_ACTIVOS, equipo.id);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" } satisfies Prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  });
}

/**
 * Los préstamos vencidos: equipos prestados con devolución anterior a hoy (AAAA-MM-DD, en Madrid), del más antiguo al
 * más reciente.
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const equipos = await listarEquipos(almacen);
  return equipos
    .filter((e) => e.estado === "prestado" && e.devolucion !== undefined && e.devolucion < hoy)
    .map((e): Vencido => ({ id: e.id, nombre: e.nombre, persona: e.persona ?? "", devolucion: e.devolucion ?? "" }))
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}

/**
 * El historial de un equipo (HU-SEG-02): sus préstamos, del más reciente al más antiguo según cuándo empezaron, con la
 * persona, la devolución y el estado. Si dos empezaron en el mismo instante, va antes el que no está devuelto: un equipo
 * solo tiene un préstamo activo, y es siempre el último. Un id que no es de ningún equipo da 404 «No existe el equipo».
 */
export async function verHistorial(almacen: Almacen, equipoId: string): Promise<EntradaHistorial[]> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamos = await almacen.listar<Prestamo>(PRESTAMOS);
  return prestamos
    .filter((p) => p.equipoId === equipo.id)
    .sort((a, b) => b.inicio.localeCompare(a.inicio) || Number(a.estado === "devuelto") - Number(b.estado === "devuelto"))
    .map(({ persona, devolucion, estado }): EntradaHistorial => ({ persona, devolucion, estado }));
}
