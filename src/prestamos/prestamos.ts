// Lógica interna del contexto «prestamos»: los demás contextos usan solo lo que exporta index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { esCuentaDeIT, listarEquipos as listarInventario, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type EstadoEquipo = Equipo["estado"];

/** Colecciones del contexto, con su id delante (lib/datos.ts). Un documento por equipo, con su id (contexto.md). */
export const ESTADOS = "prestamos_estadosEquipo";
/** Un documento por reserva o préstamo (contexto.md). */
export const HISTORIAL = "prestamos_historialPrestamos";

export const MENSAJES = {
  noExiste: "No existe el equipo",
  noDisponible: "El equipo no está disponible",
  faltaDevolucion: "Falta la fecha de devolución",
  devolucionNoValida: "La fecha de devolución no es válida",
  devolucionPasada: "La fecha de devolución ya ha pasado",
  noReservado: "El equipo no está reservado",
  noPrestado: "El equipo no está prestado",
  faltanPersonaODevolucion: "Faltan la persona o la fecha de devolución",
  soloIT: "Solo IT puede hacer esto.",
} as const;

export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];

/** Un error de una operación con su código HTTP y el mensaje que ve la persona. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 409,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** Una reserva o un préstamo del historial de un equipo. */
export interface DocumentoHistorial {
  id: string;
  equipo: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

/** El estado actual de un equipo; sin documento, el equipo está disponible. */
export interface DocumentoEstado {
  id: string;
  estado: EstadoEquipo;
  persona?: string;
  devolucion?: string;
  /** El id de la reserva o el préstamo en curso en el historial, para cambiar su estado sin buscarlo. */
  historial?: string;
}

/**
 * Todos los equipos del inventario con su estado. Si están reservados o prestados llevan la persona y la fecha de
 * devolución; si están disponibles, ninguna de las dos.
 */
export async function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, estados] = await Promise.all([listarInventario(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const porId = new Map(estados.map((e) => [e.id, e]));
  return equipos.map(({ id, nombre }) => {
    const actual = porId.get(id);
    if (!actual || actual.estado === "disponible") return { id, nombre, estado: "disponible" as const };
    return {
      id,
      nombre,
      estado: actual.estado,
      ...(actual.persona !== undefined ? { persona: actual.persona } : {}),
      ...(actual.devolucion !== undefined ? { devolucion: actual.devolucion } : {}),
    };
  });
}

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Si el texto es una fecha AAAA-MM-DD que existe en el calendario. */
export function esFechaReal(texto: string): boolean {
  const partes = FECHA.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

// El formato de fecha de en-CA es AAAA-MM-DD.
const MADRID = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" });

/** El día de ese instante en Madrid, como AAAA-MM-DD (contexto.md: «hoy» es el día en Madrid). */
export function hoyEnMadrid(ahora: Date): string {
  return MADRID.format(ahora);
}

/** La fecha de devolución del cuerpo de la petición; 400 si falta, no es una fecha real o es anterior a hoy. */
function devolucionDe(cuerpo: unknown, hoy: string): string {
  const devolucion = typeof cuerpo === "object" && cuerpo !== null && "devolucion" in cuerpo ? cuerpo.devolucion : undefined;
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, MENSAJES.faltaDevolucion);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, MENSAJES.devolucionNoValida);
  // Las dos son AAAA-MM-DD, así que el orden de los textos es el de las fechas.
  if (devolucion < hoy) throw new ErrorDePrestamos(400, MENSAJES.devolucionPasada);
  return devolucion;
}

/**
 * Reserva un equipo disponible a nombre de quien lo pide, hasta la fecha de devolución del cuerpo, que no puede ser
 * anterior a hoy en Madrid según el reloj `ahora`. El estado se lee y se escribe en una misma transacción, así que de
 * dos solicitudes a la vez solo sale bien una (ADR 0001).
 */
export async function solicitarEquipo(
  almacen: Almacen,
  id: string,
  persona: string,
  cuerpo: unknown,
  ahora: () => Date = () => new Date(),
  nuevoId: () => string = randomUUID,
): Promise<Equipo> {
  const instante = ahora();
  const devolucion = devolucionDe(cuerpo, hoyEnMadrid(instante));
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, id);
    if (!equipo) throw new ErrorDePrestamos(404, MENSAJES.noExiste);
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (actual && actual.estado !== "disponible") throw new ErrorDePrestamos(409, MENSAJES.noDisponible);
    const entrada: DocumentoHistorial = { id: nuevoId(), equipo: equipo.id, persona, devolucion, estado: "reservado", creado: instante.toISOString() };
    const estado: DocumentoEstado = { id: equipo.id, estado: "reservado", persona, devolucion, historial: entrada.id };
    tx.guardar(ESTADOS, equipo.id, estado);
    tx.guardar(HISTORIAL, entrada.id, entrada);
    return { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion };
  });
}

/**
 * IT entrega un equipo reservado: pasa a prestado con la misma persona y fecha de devolución de la solicitud, y su
 * reserva del historial pasa a préstamo. Solo una Cuenta de IT puede hacerlo (403). El estado se lee y se escribe en
 * una misma transacción, así que un equipo solo se entrega una vez (ADR 0001).
 */
export async function entregarEquipo(
  almacen: Almacen,
  id: string,
  email: string,
  ahora: () => Date = () => new Date(),
  nuevoId: () => string = randomUUID,
): Promise<Equipo> {
  if (!esCuentaDeIT(email)) throw new ErrorDePrestamos(403, MENSAJES.soloIT);
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, id);
    if (!equipo) throw new ErrorDePrestamos(404, MENSAJES.noExiste);
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (!actual || actual.estado !== "reservado" || actual.persona === undefined || actual.devolucion === undefined) {
      throw new ErrorDePrestamos(409, MENSAJES.noReservado);
    }
    const { persona, devolucion } = actual;
    const reserva = actual.historial ? await tx.obtener<DocumentoHistorial>(HISTORIAL, actual.historial) : undefined;
    // Sin su reserva en el historial (un dato anterior al enlace), el préstamo se apunta como una entrada nueva.
    const entrada: DocumentoHistorial = reserva
      ? { ...reserva, estado: "prestado" }
      : { id: nuevoId(), equipo: equipo.id, persona, devolucion, estado: "prestado", creado: ahora().toISOString() };
    const estado: DocumentoEstado = { id: equipo.id, estado: "prestado", persona, devolucion, historial: entrada.id };
    tx.guardar(ESTADOS, equipo.id, estado);
    tx.guardar(HISTORIAL, entrada.id, entrada);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
  });
}

/** Un campo de texto del cuerpo de la petición, o undefined si no está. */
function campoDe(cuerpo: unknown, campo: string): unknown {
  return typeof cuerpo === "object" && cuerpo !== null && campo in cuerpo ? (cuerpo as Record<string, unknown>)[campo] : undefined;
}

const falta = (valor: unknown) => valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "");

/**
 * La persona y la fecha de devolución de un préstamo en el mostrador; 400 si falta alguna o la fecha no es real. La
 * fecha puede ser anterior a hoy: IT a veces apunta los préstamos con retraso (contexto.md).
 */
function prestamoDe(cuerpo: unknown): { persona: string; devolucion: string } {
  const persona = campoDe(cuerpo, "persona");
  const devolucion = campoDe(cuerpo, "devolucion");
  if (falta(persona) || typeof persona !== "string" || falta(devolucion)) throw new ErrorDePrestamos(400, MENSAJES.faltanPersonaODevolucion);
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) throw new ErrorDePrestamos(400, MENSAJES.devolucionNoValida);
  return { persona: persona.trim(), devolucion };
}

/**
 * IT presta en el mostrador un equipo disponible a la persona del cuerpo, hasta su fecha de devolución, sin solicitud
 * previa. Solo una Cuenta de IT puede hacerlo (403). El estado se lee y se escribe en una misma transacción, así que de
 * un préstamo y una solicitud a la vez sobre el mismo equipo solo sale bien uno (ADR 0001).
 */
export async function prestarEquipo(
  almacen: Almacen,
  id: string,
  email: string,
  cuerpo: unknown,
  ahora: () => Date = () => new Date(),
  nuevoId: () => string = randomUUID,
): Promise<Equipo> {
  if (!esCuentaDeIT(email)) throw new ErrorDePrestamos(403, MENSAJES.soloIT);
  const { persona, devolucion } = prestamoDe(cuerpo);
  const instante = ahora();
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, id);
    if (!equipo) throw new ErrorDePrestamos(404, MENSAJES.noExiste);
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (actual && actual.estado !== "disponible") throw new ErrorDePrestamos(409, MENSAJES.noDisponible);
    const entrada: DocumentoHistorial = { id: nuevoId(), equipo: equipo.id, persona, devolucion, estado: "prestado", creado: instante.toISOString() };
    const estado: DocumentoEstado = { id: equipo.id, estado: "prestado", persona, devolucion, historial: entrada.id };
    tx.guardar(ESTADOS, equipo.id, estado);
    tx.guardar(HISTORIAL, entrada.id, entrada);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
  });
}

/**
 * IT apunta la devolución de un equipo prestado: vuelve a disponible, sin persona ni fecha de devolución, y su préstamo
 * del historial pasa a devuelto. Solo una Cuenta de IT puede hacerlo (403). El estado se lee y se escribe en una misma
 * transacción, así que un préstamo solo se devuelve una vez (ADR 0001).
 */
export async function registrarDevolucion(almacen: Almacen, id: string, email: string): Promise<Equipo> {
  if (!esCuentaDeIT(email)) throw new ErrorDePrestamos(403, MENSAJES.soloIT);
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, id);
    if (!equipo) throw new ErrorDePrestamos(404, MENSAJES.noExiste);
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, equipo.id);
    if (!actual || actual.estado !== "prestado") throw new ErrorDePrestamos(409, MENSAJES.noPrestado);
    const prestamo = actual.historial ? await tx.obtener<DocumentoHistorial>(HISTORIAL, actual.historial) : undefined;
    const estado: DocumentoEstado = { id: equipo.id, estado: "disponible" };
    tx.guardar(ESTADOS, equipo.id, estado);
    // Sin su préstamo en el historial (un dato anterior al enlace), no hay entrada que cerrar.
    if (prestamo) tx.guardar(HISTORIAL, prestamo.id, { ...prestamo, estado: "devuelto" });
    return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  });
}

/**
 * Los préstamos vencidos: los equipos prestados con fecha de devolución anterior a hoy en Madrid según el reloj
 * `ahora`, del más antiguo al más reciente. Las reservas nunca están vencidas. Solo para una Cuenta de IT (403).
 */
export async function listarVencidos(almacen: Almacen, email: string, ahora: () => Date = () => new Date()): Promise<Vencido[]> {
  if (!esCuentaDeIT(email)) throw new ErrorDePrestamos(403, MENSAJES.soloIT);
  const hoy = hoyEnMadrid(ahora());
  const [equipos, estados] = await Promise.all([listarInventario(almacen), almacen.listar<DocumentoEstado>(ESTADOS)]);
  const nombres = new Map(equipos.map((e) => [e.id, e.nombre]));
  const vencidos: Vencido[] = [];
  for (const { id, estado, persona, devolucion } of estados) {
    const nombre = nombres.get(id);
    // Las dos son AAAA-MM-DD, así que el orden de los textos es el de las fechas.
    if (estado !== "prestado" || nombre === undefined || persona === undefined || devolucion === undefined || devolucion >= hoy) continue;
    vencidos.push({ id, nombre, persona, devolucion });
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}

/**
 * El historial de un equipo: sus reservas y préstamos, del más reciente al más antiguo según cuándo se crearon, con la
 * persona, la fecha de devolución y el estado. Solo para una Cuenta de IT (403); 404 si el equipo no existe.
 */
export async function obtenerHistorial(almacen: Almacen, id: string, email: string): Promise<EntradaHistorial[]> {
  if (!esCuentaDeIT(email)) throw new ErrorDePrestamos(403, MENSAJES.soloIT);
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, MENSAJES.noExiste);
  const entradas = await almacen.listar<DocumentoHistorial>(HISTORIAL);
  return entradas
    .filter((e) => e.equipo === equipo.id)
    // La reserva o el préstamo en curso, si lo hay, es siempre el más reciente (ADR 0001), aunque se creara en el mismo
    // milisegundo que la devolución anterior. El resto va por su fecha de creación: ISO en UTC, así que el orden de los
    // textos es el de los instantes.
    .sort((a, b) => Number(b.estado !== "devuelto") - Number(a.estado !== "devuelto") || b.creado.localeCompare(a.creado))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}
