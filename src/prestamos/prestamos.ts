// Lógica interna del contexto «prestamos»: el estado de cada equipo según su préstamo activo (HU-ACC-01, HU-INV-02),
// la solicitud de un equipo con su fecha de devolución validada (HU-PRE-01, HU-PRE-06), sin prestarlo dos veces a la vez (HU-PRE-05), su entrega por IT (HU-PRE-02), el préstamo en el mostrador (HU-PRE-03), su devolución (HU-PRE-04) y los préstamos vencidos y el historial de un equipo, solo de IT (HU-ACC-02, HU-CON-01, HU-CON-02). Los demás contextos no pueden
// importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { esCuentaDeIT, listarEquipos, obtenerEquipo, SOLO_IT } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];
type ErrorDeLaApi = components["schemas"]["Error"];

/** Un préstamo, con su estado (contexto.md, «Modelo»). */
export interface Prestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

/** El préstamo activo de un equipo: el documento de prestamos_activos/<id del equipo>. */
export interface PrestamoActivo {
  prestamoId: string;
}

export const PRESTAMOS = "prestamos_prestamos";
export const ACTIVOS = "prestamos_activos";

/** Todos los equipos, por nombre, con su estado: disponible, o el de su préstamo activo con su persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const [equipos, activos, prestamos] = await Promise.all([
    listarEquipos(almacen),
    almacen.listar<PrestamoActivo>(ACTIVOS),
    almacen.listar<Prestamo>(PRESTAMOS),
  ]);
  const porId = new Map(prestamos.map((p) => [p.id, p]));
  const activoDe = new Map<string, Prestamo>();
  for (const { prestamoId } of activos) {
    const prestamo = porId.get(prestamoId);
    if (prestamo) activoDe.set(prestamo.equipoId, prestamo);
  }
  return equipos.map(({ id, nombre }) => {
    const prestamo = activoDe.get(id);
    if (!prestamo || prestamo.estado === "devuelto") return { id, nombre, estado: "disponible" };
    return { id, nombre, estado: prestamo.estado, persona: prestamo.persona, devolucion: prestamo.devolucion };
  });
}

/** El día de hoy en Madrid (zona Europe/Madrid), como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** Si el texto es una fecha AAAA-MM-DD que existe en el calendario (2026-02-30 no existe). */
export function esFechaReal(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";

export type ResultadoSolicitud =
  | { status: 201; cuerpo: EquipoConEstado }
  | { status: 400 | 401 | 404 | 409; cuerpo: ErrorDeLaApi };

/**
 * Pide un equipo disponible: queda reservado a nombre del correo de la sesión hasta la fecha de devolución, que tiene
 * que ser una fecha real no anterior a hoy en Madrid. El préstamo activo se crea en la misma transacción que comprueba
 * que no hay otro, así que un equipo no se reserva dos veces (ADR 0003).
 */
export async function solicitarEquipo(
  almacen: Almacen,
  email: string | null | undefined,
  equipoId: string,
  cuerpo: unknown,
  hoy: string = hoyEnMadrid(),
): Promise<ResultadoSolicitud> {
  if (!email) return { status: 401, cuerpo: { error: "Inicia sesión con Google." } };
  const devolucion = cuerpo && typeof cuerpo === "object" ? (cuerpo as { devolucion?: unknown }).devolucion : undefined;
  if (devolucion === undefined || devolucion === null || devolucion === "") {
    return { status: 400, cuerpo: { error: "Falta la fecha de devolución" } };
  }
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) {
    return { status: 400, cuerpo: { error: "La fecha de devolución no es válida" } };
  }
  if (devolucion < hoy) return { status: 400, cuerpo: { error: "La fecha de devolución ya ha pasado" } };
  return ocuparEquipo(almacen, equipoId, email, devolucion, "reservado");
}

export type ResultadoOcupar = { status: 201; cuerpo: EquipoConEstado } | { status: 404 | 409; cuerpo: ErrorDeLaApi };

/**
 * El cambio de estado atómico que comparten la solicitud (reservado) y el préstamo en el mostrador (prestado) (HU-PRE-05):
 * en una sola transacción comprueba que el equipo existe y no tiene un préstamo activo, y crea el préstamo y lo apunta
 * como el activo del equipo. Con dos peticiones a la vez sobre el mismo equipo, una sale bien y la otra recibe 409
 * «El equipo no está disponible», así que ningún equipo queda a nombre de dos personas (ADR 0003).
 */
export function ocuparEquipo(
  almacen: Almacen,
  equipoId: string,
  persona: string,
  devolucion: string,
  estado: "reservado" | "prestado",
): Promise<ResultadoOcupar> {
  return almacen.transaccion<ResultadoOcupar>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
    const activo = await tx.obtener<PrestamoActivo>(ACTIVOS, equipoId);
    if (activo) {
      const prestamo = await tx.obtener<Prestamo>(PRESTAMOS, activo.prestamoId);
      if (prestamo && prestamo.estado !== "devuelto") return { status: 409, cuerpo: { error: NO_DISPONIBLE } };
    }
    const prestamo: Prestamo = { id: randomUUID(), equipoId, persona, devolucion, estado, creado: new Date().toISOString() };
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
    tx.guardar(ACTIVOS, equipoId, { prestamoId: prestamo.id } satisfies PrestamoActivo);
    return { status: 201, cuerpo: { id: equipo.id, nombre: equipo.nombre, estado, persona, devolucion } };
  });
}

/** El cuerpo de POST /api/equipos/{id}/prestamo tal como llega, sin validar. */
interface CuerpoPrestamo {
  persona?: unknown;
  devolucion?: unknown;
}

export type ResultadoPrestamo =
  | { status: 201; cuerpo: EquipoConEstado }
  | { status: 400 | 403 | 404 | 409; cuerpo: ErrorDeLaApi };

/**
 * Presta en el mostrador un equipo disponible a la persona indicada hasta la fecha de devolución (HU-PRE-03). Solo una
 * cuenta de IT; cualquier otra recibe 403 y el equipo sigue disponible. La fecha tiene que ser real, pero puede ser
 * anterior a hoy (IT apunta préstamos con retraso), y entonces el préstamo aparece ya entre los vencidos. Comparte con la
 * solicitud la transacción que impide prestar un equipo dos veces (HU-PRE-05).
 */
export async function prestarEquipo(
  almacen: Almacen,
  email: string | null | undefined,
  equipoId: string,
  cuerpo: unknown,
  correosIT?: string,
): Promise<ResultadoPrestamo> {
  if (!esCuentaDeIT(email, correosIT)) return { status: 403, cuerpo: { error: SOLO_IT } };
  const { persona, devolucion }: CuerpoPrestamo = cuerpo && typeof cuerpo === "object" ? cuerpo : {};
  const falta = (valor: unknown) => valor === undefined || valor === null || (typeof valor === "string" && valor.trim() === "");
  if (falta(persona) || falta(devolucion) || typeof persona !== "string") {
    return { status: 400, cuerpo: { error: "Faltan la persona o la fecha de devolución" } };
  }
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) {
    return { status: 400, cuerpo: { error: "La fecha de devolución no es válida" } };
  }
  return ocuparEquipo(almacen, equipoId, persona.trim(), devolucion, "prestado");
}

export const NO_RESERVADO = "El equipo no está reservado";

export type ResultadoEntrega = { status: 200; cuerpo: EquipoConEstado } | { status: 403 | 404 | 409; cuerpo: ErrorDeLaApi };

/**
 * Entrega un equipo reservado: su préstamo activo pasa a prestado con la misma persona y fecha de devolución de la
 * solicitud. Solo una cuenta de IT; cualquier otra recibe 403 y el equipo sigue reservado. Se lee y se escribe en la
 * misma transacción, así que un equipo no se entrega dos veces.
 */
export async function entregarEquipo(
  almacen: Almacen,
  email: string | null | undefined,
  equipoId: string,
  correosIT?: string,
): Promise<ResultadoEntrega> {
  if (!esCuentaDeIT(email, correosIT)) return { status: 403, cuerpo: { error: SOLO_IT } };
  return almacen.transaccion<ResultadoEntrega>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
    const activo = await tx.obtener<PrestamoActivo>(ACTIVOS, equipoId);
    const prestamo = activo ? await tx.obtener<Prestamo>(PRESTAMOS, activo.prestamoId) : undefined;
    if (!prestamo || prestamo.estado !== "reservado") return { status: 409, cuerpo: { error: NO_RESERVADO } };
    tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "prestado" } satisfies Prestamo);
    return {
      status: 200,
      cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: prestamo.persona, devolucion: prestamo.devolucion },
    };
  });
}

export const NO_PRESTADO = "El equipo no está prestado";

export type ResultadoDevolucion = { status: 200; cuerpo: EquipoConEstado } | { status: 403 | 404 | 409; cuerpo: ErrorDeLaApi };

/**
 * Apunta la devolución de un equipo prestado: su préstamo pasa a devuelto (queda en el historial) y el equipo deja de
 * tener préstamo activo, así que queda disponible, sin persona ni fecha. Solo una cuenta de IT; cualquier otra recibe 403
 * y el equipo sigue prestado. Se lee y se escribe en la misma transacción, así que un equipo no se devuelve dos veces.
 */
export async function registrarDevolucion(
  almacen: Almacen,
  email: string | null | undefined,
  equipoId: string,
  correosIT?: string,
): Promise<ResultadoDevolucion> {
  if (!esCuentaDeIT(email, correosIT)) return { status: 403, cuerpo: { error: SOLO_IT } };
  return almacen.transaccion<ResultadoDevolucion>(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
    const activo = await tx.obtener<PrestamoActivo>(ACTIVOS, equipoId);
    const prestamo = activo ? await tx.obtener<Prestamo>(PRESTAMOS, activo.prestamoId) : undefined;
    if (!prestamo || prestamo.estado !== "prestado") return { status: 409, cuerpo: { error: NO_PRESTADO } };
    tx.guardar(PRESTAMOS, prestamo.id, { ...prestamo, estado: "devuelto" } satisfies Prestamo);
    tx.borrar(ACTIVOS, equipoId);
    return { status: 200, cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "disponible" } };
  });
}

export type ResultadoVencidos = { status: 200; cuerpo: Vencido[] } | { status: 403; cuerpo: ErrorDeLaApi };

/**
 * Los préstamos prestados con fecha de devolución anterior a hoy, del más antiguo al más reciente, con el id y el nombre
 * de su equipo. Solo una cuenta de IT; cualquier otra recibe 403 «Solo IT puede hacer esto.».
 */
export async function listarVencidos(
  almacen: Almacen,
  email: string | null | undefined,
  hoy: string = hoyEnMadrid(),
  correosIT?: string,
): Promise<ResultadoVencidos> {
  if (!esCuentaDeIT(email, correosIT)) return { status: 403, cuerpo: { error: SOLO_IT } };
  const [equipos, prestamos] = await Promise.all([listarEquipos(almacen), almacen.listar<Prestamo>(PRESTAMOS)]);
  const nombreDe = new Map(equipos.map((e) => [e.id, e.nombre]));
  const vencidos = prestamos
    .filter((p) => p.estado === "prestado" && p.devolucion < hoy && nombreDe.has(p.equipoId))
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.creado.localeCompare(b.creado))
    .map((p) => ({ id: p.equipoId, nombre: nombreDe.get(p.equipoId) ?? "", persona: p.persona, devolucion: p.devolucion }));
  return { status: 200, cuerpo: vencidos };
}

export type ResultadoHistorial = { status: 200; cuerpo: EntradaHistorial[] } | { status: 403 | 404; cuerpo: ErrorDeLaApi };

/**
 * Todos los préstamos de un equipo, del más reciente al más antiguo, con su persona, fecha de devolución y estado
 * (HU-CON-02). Si dos se crearon en el mismo instante, el que no está devuelto va primero: un equipo solo tiene un
 * préstamo activo, y los devueltos son anteriores a él. Solo una cuenta de IT; cualquier otra recibe 403.
 */
export async function obtenerHistorial(
  almacen: Almacen,
  email: string | null | undefined,
  equipoId: string,
  correosIT?: string,
): Promise<ResultadoHistorial> {
  if (!esCuentaDeIT(email, correosIT)) return { status: 403, cuerpo: { error: SOLO_IT } };
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
  const devuelto = (p: Prestamo) => (p.estado === "devuelto" ? 1 : 0);
  const historial = (await almacen.listar<Prestamo>(PRESTAMOS))
    .filter((p) => p.equipoId === equipoId)
    .sort((a, b) => b.creado.localeCompare(a.creado) || devuelto(a) - devuelto(b))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
  return { status: 200, cuerpo: historial };
}
