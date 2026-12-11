// Lógica interna del contexto «Préstamos»: los demás contextos no pueden importar este fichero, solo index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarInventario, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
type Estado = Equipo["estado"];
/** Una entrada del historial como la da la API. */
export type EntradaHistorialApi = components["schemas"]["EntradaHistorial"];
type EstadoHistorial = EntradaHistorialApi["estado"];

/** La situación de un equipo: un documento por equipo, con el id del equipo. Sin documento, está disponible. */
export interface Situacion {
  id: string;
  estado: Estado;
  persona?: string;
  devolucion?: string;
  /** La entrada del historial del préstamo en curso, que cierran la entrega y la devolución. */
  idHistorial?: string;
}

/** Una entrada del historial: un préstamo de un equipo. */
export interface EntradaHistorial {
  id: string;
  idEquipo: string;
  persona: string;
  devolucion: string;
  estado: EstadoHistorial;
  creada: string;
}

/** Las situaciones de los equipos, escritas solo por este contexto. */
export const SITUACIONES = "prestamos_situaciones";
/** El historial de préstamos de los equipos, escrito solo por este contexto. */
export const HISTORIAL = "prestamos_historial";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const NO_EXISTE = "No existe el equipo";
export const FALTA_DEVOLUCION = "Falta la fecha de devolución";
export const DEVOLUCION_NO_VALIDA = "La fecha de devolución no es válida";
export const DEVOLUCION_PASADA = "La fecha de devolución ya ha pasado";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const NO_RESERVADO = "El equipo no está reservado";
export const FALTAN_PERSONA_O_DEVOLUCION = "Faltan la persona o la fecha de devolución";
export const NO_PRESTADO = "El equipo no está prestado";

/** Un error de la API: el código HTTP y el mensaje exacto del anexo, que se envía como {"error": "<mensaje>"}. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** Si el texto es AAAA-MM-DD y además una fecha real (2026-02-30 no lo es). */
export function esFechaReal(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** Cuenta de IT: el correo está en la lista de CORREOS_IT (separada por comas), sin distinguir mayúsculas. */
export function esCuentaDeIt(email: string, correosIt: string | undefined): boolean {
  const buscado = email.trim().toLowerCase();
  if (!buscado) return false;
  return (correosIt ?? "")
    .split(",")
    .map((correo) => correo.trim().toLowerCase())
    .some((correo) => correo === buscado);
}

/** El día de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** Un equipo con su situación: persona y devolución solo si está reservado o prestado. */
function conSituacion(id: string, nombre: string, situacion: Situacion | undefined): Equipo {
  if (!situacion || situacion.estado === "disponible") return { id, nombre, estado: "disponible" };
  const equipo: Equipo = { id, nombre, estado: situacion.estado };
  if (situacion.persona !== undefined) equipo.persona = situacion.persona;
  if (situacion.devolucion !== undefined) equipo.devolucion = situacion.devolucion;
  return equipo;
}

/** Todos los equipos del inventario, por nombre, con su estado y, si están reservados o prestados, persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, situaciones] = await Promise.all([
    listarInventario(almacen),
    almacen.listar<Situacion>(SITUACIONES),
  ]);
  const porEquipo = new Map(situaciones.map((s) => [s.id, s]));
  return equipos.map(({ id, nombre }) => conSituacion(id, nombre, porEquipo.get(id)));
}

/** Los equipos prestados con devolución anterior a hoy, del más antiguo al más reciente. */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const vencidos: Vencido[] = [];
  for (const equipo of await listarEquiposConEstado(almacen)) {
    if (equipo.estado === "prestado" && equipo.persona !== undefined && equipo.devolucion !== undefined && equipo.devolucion < hoy) {
      vencidos.push({ id: equipo.id, nombre: equipo.nombre, persona: equipo.persona, devolucion: equipo.devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}

/**
 * El historial de un equipo: sus préstamos del más reciente al más antiguo, con persona, devolución y estado
 * (reservado, prestado o devuelto). Un equipo que no está en el inventario da 404 «No existe el equipo».
 */
export async function listarHistorial(almacen: Almacen, id: string): Promise<EntradaHistorialApi[]> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const entradas = (await almacen.listar<EntradaHistorial>(HISTORIAL)).filter((entrada) => entrada.idEquipo === id);
  entradas.sort((a, b) => b.creada.localeCompare(a.creada));
  return entradas.map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}

/**
 * La solicitud de un equipo: queda reservado a nombre de la persona con su devolución, y se abre su entrada del
 * historial en la misma transacción (ADR 0001), así dos solicitudes a la vez no lo reservan dos veces.
 */
export async function solicitarEquipo(almacen: Almacen, id: string, persona: string, devolucion: unknown, hoy: string): Promise<Equipo> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTA_DEVOLUCION);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  if (devolucion < hoy) throw new ErrorDePrestamos(400, DEVOLUCION_PASADA);

  return almacen.transaccion(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, id);
    if (situacion && situacion.estado !== "disponible") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const idHistorial = randomUUID();
    const nueva: Situacion = { id, estado: "reservado", persona, devolucion, idHistorial };
    const entrada: EntradaHistorial = { id: idHistorial, idEquipo: id, persona, devolucion, estado: "reservado", creada: new Date().toISOString() };
    tx.guardar(SITUACIONES, id, nueva);
    tx.guardar(HISTORIAL, idHistorial, entrada);
    return conSituacion(id, equipo.nombre, nueva);
  });
}

/**
 * El préstamo en el mostrador: IT presta un equipo disponible a la persona con su devolución, que puede ser anterior a
 * hoy (un préstamo que se apunta con retraso ya sale entre los vencidos). Queda prestado y se abre su entrada del
 * historial en la misma transacción (ADR 0001), así un préstamo y una solicitud a la vez nunca salen bien los dos.
 */
export async function prestarEquipo(almacen: Almacen, id: string, persona: unknown, devolucion: unknown): Promise<Equipo> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const quien = typeof persona === "string" ? persona.trim() : "";
  if (!quien || devolucion === undefined || devolucion === null || devolucion === "") {
    throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_DEVOLUCION);
  }
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);

  return almacen.transaccion(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, id);
    if (situacion && situacion.estado !== "disponible") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    const idHistorial = randomUUID();
    const nueva: Situacion = { id, estado: "prestado", persona: quien, devolucion, idHistorial };
    const entrada: EntradaHistorial = { id: idHistorial, idEquipo: id, persona: quien, devolucion, estado: "prestado", creada: new Date().toISOString() };
    tx.guardar(SITUACIONES, id, nueva);
    tx.guardar(HISTORIAL, idHistorial, entrada);
    return conSituacion(id, equipo.nombre, nueva);
  });
}

/**
 * La entrega de un equipo reservado: pasa a prestado con la misma persona y devolución de la solicitud, y su entrada
 * del historial pasa a prestado en la misma transacción (ADR 0001), así dos entregas a la vez no lo entregan dos veces.
 */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<Equipo> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);

  return almacen.transaccion(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, id);
    if (!situacion || situacion.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    const entrada = situacion.idHistorial ? await tx.obtener<EntradaHistorial>(HISTORIAL, situacion.idHistorial) : undefined;
    const nueva: Situacion = { ...situacion, estado: "prestado" };
    tx.guardar(SITUACIONES, id, nueva);
    if (entrada) tx.guardar(HISTORIAL, entrada.id, { ...entrada, estado: "prestado" });
    return conSituacion(id, equipo.nombre, nueva);
  });
}

/**
 * La devolución de un equipo prestado: vuelve a estar disponible, sin persona ni devolución, y su entrada del historial
 * pasa a devuelto en la misma transacción (ADR 0001), así dos devoluciones a la vez no lo devuelven dos veces.
 */
export async function registrarDevolucion(almacen: Almacen, id: string): Promise<Equipo> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);

  return almacen.transaccion(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, id);
    if (!situacion || situacion.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    const entrada = situacion.idHistorial ? await tx.obtener<EntradaHistorial>(HISTORIAL, situacion.idHistorial) : undefined;
    // Sin documento de situación, el equipo está disponible.
    tx.borrar(SITUACIONES, id);
    if (entrada) tx.guardar(HISTORIAL, entrada.id, { ...entrada, estado: "devuelto" });
    return conSituacion(id, equipo.nombre, undefined);
  });
}
