// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];

export const FALTA_FECHA = "Falta la fecha de devolución";
export const FECHA_NO_VALIDA = "La fecha de devolución no es válida";
export const FECHA_PASADA = "La fecha de devolución ya ha pasado";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const NO_RESERVADO = "El equipo no está reservado";
export const NO_PRESTADO = "El equipo no está prestado";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTAN_PERSONA_O_FECHA = "Faltan la persona o la fecha de devolución";

/** Si el correo es de una cuenta de IT: está en CORREOS_IT (separados por comas), sin distinguir mayúsculas. */
export function esCuentaDeIt(email: string, correosIt: string | undefined): boolean {
  const correo = email.trim().toLowerCase();
  if (!correo) return false;
  return (correosIt ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .some((c) => c === correo);
}

/**
 * Colecciones del contexto (ADR 0001): el estado de cada equipo, con su id como clave, y los préstamos del historial.
 * Sin documento de estado, un equipo está disponible.
 */
export const ESTADOS = "prestamos_estados";
export const PRESTAMOS = "prestamos";

/** El estado de un equipo reservado o prestado: a quién, hasta cuándo y el préstamo activo. */
export interface EstadoEquipo {
  idEquipo: string;
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  idPrestamo: string;
}

/** Un préstamo del historial: de qué equipo, a quién, hasta cuándo, en qué estado está y cuándo empezó. */
export interface Prestamo {
  id: string;
  idEquipo: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  inicio: string;
}

/** La fecha de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date): string {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ahora);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

/** Si el texto es una fecha AAAA-MM-DD que existe: «2026-02-30» no existe. */
export function esFechaReal(texto: string): boolean {
  const encontrada = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!encontrada) return false;
  const [anio, mes, dia] = [Number(encontrada[1]), Number(encontrada[2]), Number(encontrada[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

export type ResultadoSolicitud =
  | { tipo: "reservado"; equipo: EquipoConEstado }
  | { tipo: "error"; status: 400 | 404 | 409; error: string };

/**
 * La persona pide el equipo con la fecha en que lo devolverá, que no puede ser anterior a hoy en Madrid. El equipo
 * queda reservado a su nombre. El estado del equipo y el préstamo se leen y escriben en una transacción, así que de dos
 * solicitudes a la vez sobre el mismo equipo solo sale bien una (ADR 0001).
 */
export async function solicitarEquipo(almacen: Almacen, idEquipo: string, persona: string, cuerpo: unknown, ahora: Date): Promise<ResultadoSolicitud> {
  const devolucion = devolucionDelCuerpo(cuerpo);
  if (devolucion === undefined) return { tipo: "error", status: 400, error: FALTA_FECHA };
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) return { tipo: "error", status: 400, error: FECHA_NO_VALIDA };
  if (devolucion < hoyEnMadrid(ahora)) return { tipo: "error", status: 400, error: FECHA_PASADA };

  return almacen.transaccion(async (tx): Promise<ResultadoSolicitud> => {
    const equipo = await obtenerEquipo(tx, idEquipo);
    const ocupado = await tx.obtener<EstadoEquipo>(ESTADOS, idEquipo);
    if (!equipo) return { tipo: "error", status: 404, error: NO_EXISTE };
    if (ocupado) return { tipo: "error", status: 409, error: NO_DISPONIBLE };
    const idPrestamo = randomUUID();
    const estado: EstadoEquipo = { idEquipo, estado: "reservado", persona, devolucion, idPrestamo };
    const prestamo: Prestamo = { id: idPrestamo, idEquipo, persona, devolucion, estado: "reservado", inicio: ahora.toISOString() };
    tx.guardar(ESTADOS, idEquipo, estado);
    tx.guardar(PRESTAMOS, idPrestamo, prestamo);
    return { tipo: "reservado", equipo: { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion } };
  });
}

export type ResultadoEntrega =
  | { tipo: "prestado"; equipo: EquipoConEstado }
  | { tipo: "error"; status: 404 | 409; error: string };

/**
 * IT entrega el equipo reservado: pasa a prestado con la misma persona y fecha de devolución, y su préstamo del
 * historial también. Se lee y escribe en una transacción, así que dos entregas a la vez no cambian el estado dos veces.
 */
export async function entregarEquipo(almacen: Almacen, idEquipo: string): Promise<ResultadoEntrega> {
  return almacen.transaccion(async (tx): Promise<ResultadoEntrega> => {
    const equipo = await obtenerEquipo(tx, idEquipo);
    if (!equipo) return { tipo: "error", status: 404, error: NO_EXISTE };
    const actual = await tx.obtener<EstadoEquipo>(ESTADOS, idEquipo);
    if (actual?.estado !== "reservado") return { tipo: "error", status: 409, error: NO_RESERVADO };
    const prestamo = await tx.obtener<Prestamo>(PRESTAMOS, actual.idPrestamo);
    const { persona, devolucion } = actual;
    tx.guardar(ESTADOS, idEquipo, { ...actual, estado: "prestado" } satisfies EstadoEquipo);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" } satisfies Prestamo);
    return { tipo: "prestado", equipo: { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion } };
  });
}

export type ResultadoPrestamo =
  | { tipo: "prestado"; equipo: EquipoConEstado }
  | { tipo: "error"; status: 400 | 404 | 409; error: string };

/**
 * IT presta en el mostrador un equipo disponible a una persona hasta una fecha de devolución, que puede ser anterior a
 * hoy porque a veces se apunta con retraso. Como la solicitud, lee y escribe el estado del equipo y el préstamo en una
 * transacción, así que de una solicitud y un préstamo a la vez sobre el mismo equipo solo sale bien uno (ADR 0001).
 */
export async function prestarEquipo(almacen: Almacen, idEquipo: string, cuerpo: unknown, ahora: Date): Promise<ResultadoPrestamo> {
  const persona = personaDelCuerpo(cuerpo);
  const devolucion = devolucionDelCuerpo(cuerpo);
  if (persona === undefined || devolucion === undefined) return { tipo: "error", status: 400, error: FALTAN_PERSONA_O_FECHA };
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) return { tipo: "error", status: 400, error: FECHA_NO_VALIDA };

  return almacen.transaccion(async (tx): Promise<ResultadoPrestamo> => {
    const equipo = await obtenerEquipo(tx, idEquipo);
    const ocupado = await tx.obtener<EstadoEquipo>(ESTADOS, idEquipo);
    if (!equipo) return { tipo: "error", status: 404, error: NO_EXISTE };
    if (ocupado) return { tipo: "error", status: 409, error: NO_DISPONIBLE };
    const idPrestamo = randomUUID();
    const estado: EstadoEquipo = { idEquipo, estado: "prestado", persona, devolucion, idPrestamo };
    const prestamo: Prestamo = { id: idPrestamo, idEquipo, persona, devolucion, estado: "prestado", inicio: ahora.toISOString() };
    tx.guardar(ESTADOS, idEquipo, estado);
    tx.guardar(PRESTAMOS, idPrestamo, prestamo);
    return { tipo: "prestado", equipo: { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion } };
  });
}

export type ResultadoDevolucion =
  | { tipo: "disponible"; equipo: EquipoConEstado }
  | { tipo: "error"; status: 404 | 409; error: string };

/**
 * IT apunta la devolución de un equipo prestado: vuelve a estar disponible, sin persona ni fecha de devolución, y su
 * préstamo del historial queda devuelto. Se lee y escribe en una transacción, así que dos devoluciones a la vez no
 * cierran el préstamo dos veces (ADR 0001).
 */
export async function devolverEquipo(almacen: Almacen, idEquipo: string): Promise<ResultadoDevolucion> {
  return almacen.transaccion(async (tx): Promise<ResultadoDevolucion> => {
    const equipo = await obtenerEquipo(tx, idEquipo);
    if (!equipo) return { tipo: "error", status: 404, error: NO_EXISTE };
    const actual = await tx.obtener<EstadoEquipo>(ESTADOS, idEquipo);
    if (actual?.estado !== "prestado") return { tipo: "error", status: 409, error: NO_PRESTADO };
    const prestamo = await tx.obtener<Prestamo>(PRESTAMOS, actual.idPrestamo);
    tx.borrar(ESTADOS, idEquipo);
    if (prestamo) tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" } satisfies Prestamo);
    return { tipo: "disponible", equipo: { id: equipo.id, nombre: equipo.nombre, estado: "disponible" } };
  });
}

/** La persona del cuerpo, sin espacios alrededor: undefined si falta, está vacía o no es un texto. */
function personaDelCuerpo(cuerpo: unknown): string | undefined {
  if (!cuerpo || typeof cuerpo !== "object") return undefined;
  const { persona } = cuerpo as Record<string, unknown>;
  if (typeof persona !== "string" || persona.trim() === "") return undefined;
  return persona.trim();
}

/** La fecha de devolución del cuerpo: undefined si falta o está vacía; si no es un texto, tal cual, para rechazarla. */
function devolucionDelCuerpo(cuerpo: unknown): unknown {
  if (!cuerpo || typeof cuerpo !== "object") return undefined;
  const { devolucion } = cuerpo as Record<string, unknown>;
  if (devolucion === undefined || devolucion === null) return undefined;
  if (typeof devolucion === "string") return devolucion.trim() === "" ? undefined : devolucion.trim();
  return devolucion;
}

/**
 * Los préstamos vencidos: los equipos prestados (no los solo reservados) cuya fecha de devolución es anterior a hoy en
 * Madrid, del más antiguo al más reciente. Uno que se devuelve hoy aún no ha vencido.
 */
export async function listarVencidos(almacen: Pick<Almacen, "listar">, ahora: Date): Promise<Vencido[]> {
  const hoy = hoyEnMadrid(ahora);
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<EstadoEquipo>(ESTADOS)]);
  const nombres = new Map(equipos.map((e) => [e.id, e.nombre]));
  return estados
    .filter((e) => e.estado === "prestado" && e.devolucion < hoy && nombres.has(e.idEquipo))
    .map((e): Vencido => ({ id: e.idEquipo, nombre: nombres.get(e.idEquipo) ?? "", persona: e.persona, devolucion: e.devolucion }))
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre));
}

export type ResultadoHistorial = { tipo: "historial"; entradas: EntradaHistorial[] } | { tipo: "error"; status: 404; error: string };

/**
 * Los préstamos que ha tenido un equipo, del más reciente al más antiguo según cuándo empezaron, con la persona, la
 * fecha de devolución y su estado (reservado, prestado o devuelto). Un equipo que no existe da 404 «No existe el equipo».
 */
export async function obtenerHistorial(almacen: Pick<Almacen, "obtener" | "listar">, idEquipo: string): Promise<ResultadoHistorial> {
  const equipo = await obtenerEquipo(almacen, idEquipo);
  if (!equipo) return { tipo: "error", status: 404, error: NO_EXISTE };
  const prestamos = await almacen.listar<Prestamo>(PRESTAMOS);
  const entradas = prestamos
    .filter((p) => p.idEquipo === idEquipo)
    .sort((a, b) => b.inicio.localeCompare(a.inicio))
    .map(({ persona, devolucion, estado }): EntradaHistorial => ({ persona, devolucion, estado }));
  return { tipo: "historial", entradas };
}

/** Todos los equipos con su estado; los reservados o prestados, también con la persona y la fecha de devolución. */
export async function equiposConEstado(almacen: Pick<Almacen, "listar">): Promise<EquipoConEstado[]> {
  const [equipos, estados] = await Promise.all([listarEquipos(almacen), almacen.listar<EstadoEquipo>(ESTADOS)]);
  const porEquipo = new Map(estados.map((e) => [e.idEquipo, e]));
  return equipos.map(({ id, nombre }): EquipoConEstado => {
    const estado = porEquipo.get(id);
    if (!estado) return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: estado.estado, persona: estado.persona, devolucion: estado.devolucion };
  });
}
