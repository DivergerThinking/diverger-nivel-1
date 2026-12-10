// Lógica interna del contexto: los demás contextos no pueden importar este fichero (ADR 0002 y contexto.md).
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";

export type Estado = "disponible" | "reservado" | "prestado";

/** Quién tiene un equipo que no está disponible, y hasta cuándo. Un documento por equipo, con el id del equipo. */
export interface Situacion {
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
  /** El id de su entrada en el historial. Las situaciones anteriores al historial no la tienen. */
  entrada?: string;
}

/** Un préstamo del historial: una entrada por préstamo, que cambia de estado al entregarlo y al devolverlo (RQ.008). */
export interface EntradaDeHistorial {
  equipo: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  /** El momento en que empezó, en ISO. Ordena el historial. */
  inicio: string;
}

/** Lo que enseña el historial de un equipo: sin el equipo ni el momento en que empezó. */
export type EntradaVisible = Pick<EntradaDeHistorial, "persona" | "devolucion" | "estado">;

export interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: Estado;
  persona?: string;
  devolucion?: string;
}

/** El error de una regla del contexto, con el código y el mensaje que devuelve la API. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** La colección del contexto, como la describe spec/contextos/prestamos/contexto.md. */
const SITUACIONES = "prestamos_equipos";

/** La colección del historial: una entrada por préstamo, con el id del equipo (contexto.md). */
const HISTORIAL = "prestamos";

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** El día de hoy en Madrid como AAAA-MM-DD. Se compara como texto con la fecha de devolución, que tiene el mismo formato. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(ahora);
}

/** Que la fecha existe en el calendario: 2026-02-30 no existe. */
function existeEnElCalendario(fecha: string): boolean {
  const [anio, mes, dia] = fecha.split("-").map(Number) as [number, number, number];
  const real = new Date(Date.UTC(anio, mes - 1, dia));
  return real.getUTCFullYear() === anio && real.getUTCMonth() === mes - 1 && real.getUTCDate() === dia;
}

/** La fecha de devolución en formato AAAA-MM-DD y real (RQ.009). La comparten pedir y prestar. */
export function validarFechaReal(devolucion: string): void {
  if (!FORMATO_FECHA.test(devolucion) || !existeEnElCalendario(devolucion)) {
    throw new ErrorDePrestamos(400, "La fecha de devolución no es válida");
  }
}

/** La fecha de devolución de una solicitud: real y no anterior a hoy (RQ.009). */
export function validarDevolucion(devolucion: string, hoy: string): void {
  validarFechaReal(devolucion);
  if (devolucion < hoy) throw new ErrorDePrestamos(400, "La fecha de devolución ya ha pasado");
}

/** Los equipos dados de alta con su estado: disponible si no tienen situación, y si la tienen, su persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo): Promise<EquipoConEstado> => {
      const situacion = await almacen.obtener<Situacion>(SITUACIONES, equipo.id);
      if (!situacion) return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return {
        id: equipo.id,
        nombre: equipo.nombre,
        estado: situacion.estado,
        persona: situacion.persona,
        devolucion: situacion.devolucion,
      };
    }),
  );
}

/** Un préstamo vencido: un equipo prestado cuya fecha de devolución ya ha pasado (RQ.007). */
export interface Vencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Los préstamos vencidos, del más antiguo al más reciente (RQ.007). `hoy` es el día de Madrid contra el que se compara la
 * devolución; por defecto, el de ahora.
 */
export async function listarVencidos(almacen: Almacen, hoy: string = hoyEnMadrid()): Promise<Vencido[]> {
  const vencidos: Vencido[] = [];
  for (const equipo of await listarEquiposConEstado(almacen)) {
    const { persona, devolucion } = equipo;
    if (equipo.estado === "prestado" && persona !== undefined && devolucion !== undefined && devolucion < hoy) {
      vencidos.push({ id: equipo.id, nombre: equipo.nombre, persona, devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}

/**
 * El historial de un equipo, del préstamo más reciente al más antiguo (RQ.008). Si el equipo no existe, responde 404.
 */
export async function obtenerHistorial(almacen: Almacen, id: string): Promise<EntradaVisible[]> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  const entradas = await almacen.listar<EntradaDeHistorial>(HISTORIAL);
  return entradas
    .filter((entrada) => entrada.equipo === id)
    .sort((a, b) => b.inicio.localeCompare(a.inicio))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}

/**
 * Pide un equipo libre: queda reservado a nombre de la persona hasta que IT lo entrega. La comprobación de que está libre
 * y la reserva van en la misma transacción, así que dos peticiones a la vez no salen bien las dos (ADR 0001).
 * `hoy` es el día de Madrid contra el que se compara la devolución; por defecto, el de ahora.
 */
export async function solicitarEquipo(
  almacen: Almacen,
  id: string,
  persona: string,
  devolucion: string,
  hoy: string = hoyEnMadrid(),
): Promise<EquipoConEstado> {
  validarDevolucion(devolucion, hoy);
  return ocupar(almacen, id, { estado: "reservado", persona, devolucion });
}

/**
 * Presta un equipo disponible en el mostrador a una persona con su fecha de devolución (RQ.005). IT puede poner una fecha
 * pasada: el préstamo ya aparece entre los vencidos. Como la solicitud, la comprobación de que está libre y el préstamo van
 * en la misma transacción (ADR 0001).
 */
export async function prestarEquipo(
  almacen: Almacen,
  id: string,
  persona: string,
  devolucion: string,
): Promise<EquipoConEstado> {
  if (persona.trim() === "" || devolucion === "") {
    throw new ErrorDePrestamos(400, "Faltan la persona o la fecha de devolución");
  }
  validarFechaReal(devolucion);
  return ocupar(almacen, id, { estado: "prestado", persona: persona.trim(), devolucion });
}

/**
 * Deja el equipo ocupado con la situación dada, si existe y está libre, y abre su entrada en el historial. Lo comparten la
 * solicitud y el préstamo; la situación y su entrada se escriben en la misma transacción (ADR 0001).
 */
async function ocupar(almacen: Almacen, id: string, situacion: Omit<Situacion, "entrada">): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(SITUACIONES, id)) throw new ErrorDePrestamos(409, "El equipo no está disponible");
    const entrada = randomUUID();
    tx.guardar(HISTORIAL, entrada, { equipo: id, ...situacion, inicio: new Date().toISOString() });
    tx.guardar(SITUACIONES, id, { ...situacion, entrada });
  });
  return { id, nombre: equipo.nombre, ...situacion };
}

/**
 * Entrega un equipo reservado: pasa a prestado con la misma persona y fecha de devolución de la solicitud (RQ.004).
 * Leer que está reservado y escribir el préstamo y su entrada van en la misma transacción, como en la solicitud (ADR 0001).
 */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  const entrega = await almacen.transaccion(async (tx): Promise<Omit<Situacion, "entrada">> => {
    const actual = await tx.obtener<Situacion>(SITUACIONES, id);
    if (!actual || actual.estado !== "reservado") throw new ErrorDePrestamos(409, "El equipo no está reservado");
    const entradaId = actual.entrada;
    const entrada = entradaId === undefined ? undefined : await tx.obtener<EntradaDeHistorial>(HISTORIAL, entradaId);
    tx.guardar(SITUACIONES, id, { ...actual, estado: "prestado" });
    if (entradaId !== undefined && entrada) tx.guardar(HISTORIAL, entradaId, { ...entrada, estado: "prestado" });
    return { estado: "prestado", persona: actual.persona, devolucion: actual.devolucion };
  });
  return { id, nombre: equipo.nombre, ...entrega };
}

/**
 * Apunta la devolución de un equipo prestado: se borra su situación y vuelve a estar disponible, sin persona ni fecha (RQ.006).
 * Leer que está prestado, borrar la situación y cerrar su entrada del historial van en la misma transacción (ADR 0001).
 */
export async function devolverEquipo(almacen: Almacen, id: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  await almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<Situacion>(SITUACIONES, id);
    if (!actual || actual.estado !== "prestado") throw new ErrorDePrestamos(409, "El equipo no está prestado");
    const entradaId = actual.entrada;
    const entrada = entradaId === undefined ? undefined : await tx.obtener<EntradaDeHistorial>(HISTORIAL, entradaId);
    tx.borrar(SITUACIONES, id);
    if (entradaId !== undefined && entrada) tx.guardar(HISTORIAL, entradaId, { ...entrada, estado: "devuelto" });
  });
  return { id, nombre: equipo.nombre, estado: "disponible" };
}
