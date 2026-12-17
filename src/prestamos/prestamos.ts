// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type EquipoDisponible = components["schemas"]["EquipoDisponible"];
export type EquipoReservado = components["schemas"]["EquipoReservado"];
export type EquipoPrestado = components["schemas"]["EquipoPrestado"];
export type ErrorDePrestamos = components["schemas"]["Error"];
export type PrestamoVencido = components["schemas"]["PrestamoVencido"];
export type Prestamo = components["schemas"]["Prestamo"];

/** El préstamo activo de un equipo, guardado en su situación. */
export interface PrestamoActivo {
  numero: number;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
}

/** La situación de un equipo (agregado, ADR 0002): su préstamo activo, si lo hay, y el número del último. */
export interface Situacion {
  equipoId: string;
  ultimoNumero: number;
  prestamoActivo: PrestamoActivo | null;
}

/** Un préstamo de un equipo, con su número dentro del equipo (empieza en 1). */
export interface DocumentoPrestamo {
  equipoId: string;
  numero: number;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

export const SITUACIONES = "prestamos_situaciones";
export const PRESTAMOS = "prestamos_prestamos";

export const SIN_SESION = "Inicia sesión con Google.";
export const FALTA_LA_FECHA = "Falta la fecha de devolución";
export const FECHA_NO_VALIDA = "La fecha de devolución no es válida";
export const FECHA_PASADA = "La fecha de devolución ya ha pasado";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const NO_RESERVADO = "El equipo no está reservado";
export const NO_PRESTADO = "El equipo no está prestado";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const FALTAN_PERSONA_O_FECHA = "Faltan la persona o la fecha de devolución";

/** El id del documento de un préstamo: `<id del equipo>_<numero>`. */
export const idDelPrestamo = (equipoId: string, numero: number) => `${equipoId}_${numero}`;

/** El día de ese instante en Madrid, como texto AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date): string {
  const partes = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(ahora);
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

/** Si el texto es AAAA-MM-DD de un día que existe: «2026-02-30» no lo es. */
export function esFechaQueExiste(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/**
 * La fecha de devolución de una solicitud, o el error que toca, en este orden: falta (sin cuerpo, sin `devolucion` o
 * vacía), no es válida (no es texto o no es un día que existe) o ya ha pasado (anterior a hoy; la de hoy vale).
 */
export function devolucionDeLaSolicitud(cuerpo: unknown, hoy: string): { fecha: string } | { error: string } {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return { error: FALTA_LA_FECHA };
  const devolucion = (cuerpo as { devolucion?: unknown }).devolucion;
  if (devolucion === undefined || devolucion === null || (typeof devolucion === "string" && !devolucion.trim())) {
    return { error: FALTA_LA_FECHA };
  }
  if (typeof devolucion !== "string" || !esFechaQueExiste(devolucion)) return { error: FECHA_NO_VALIDA };
  // Las dos son AAAA-MM-DD: compararlas como texto es compararlas como fechas.
  if (devolucion < hoy) return { error: FECHA_PASADA };
  return { fecha: devolucion };
}

export type ResultadoSolicitud =
  | { status: 201; cuerpo: EquipoReservado }
  | { status: 400 | 404 | 409; cuerpo: ErrorDePrestamos };

/**
 * La persona de la sesión pide un equipo disponible, que queda reservado a su nombre hasta la fecha de devolución.
 * Comprueba los datos (400), que el equipo existe (404) y, en una transacción con su situación, que está disponible
 * (409): dos solicitudes a la vez del mismo equipo dan un 201 y un 409 (ADR 0002). `hoy` es el día en Madrid.
 */
export async function solicitarEquipo(
  almacen: Almacen,
  equipoId: string,
  persona: string,
  cuerpo: unknown,
  hoy: string,
): Promise<ResultadoSolicitud> {
  const devolucion = devolucionDeLaSolicitud(cuerpo, hoy);
  if ("error" in devolucion) return { status: 400, cuerpo: { error: devolucion.error } };
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
  return almacen.transaccion<ResultadoSolicitud>(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, equipo.id);
    if (situacion?.prestamoActivo) return { status: 409, cuerpo: { error: NO_DISPONIBLE } };
    const numero = (situacion?.ultimoNumero ?? 0) + 1;
    const prestamoActivo: PrestamoActivo = { numero, persona, devolucion: devolucion.fecha, estado: "reservado" };
    tx.guardar(SITUACIONES, equipo.id, { equipoId: equipo.id, ultimoNumero: numero, prestamoActivo } satisfies Situacion);
    tx.guardar(PRESTAMOS, idDelPrestamo(equipo.id, numero), { equipoId: equipo.id, ...prestamoActivo } satisfies DocumentoPrestamo);
    return {
      status: 201,
      cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion: devolucion.fecha },
    };
  });
}

export type ResultadoEntrega =
  | { status: 200; cuerpo: EquipoPrestado }
  | { status: 404 | 409; cuerpo: ErrorDePrestamos };

/**
 * IT entrega un equipo reservado, que pasa a prestado con la misma persona y fecha de devolución: es el mismo préstamo,
 * que cambia de estado. Comprueba que el equipo existe (404) y, en una transacción con su situación, que está reservado
 * (409): dos entregas a la vez dan un 200 y un 409 (ADR 0002). El permiso de IT lo comprueba antes quien llama.
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<ResultadoEntrega> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
  return almacen.transaccion<ResultadoEntrega>(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, equipo.id);
    const reserva = situacion?.prestamoActivo;
    if (!situacion || !reserva || reserva.estado !== "reservado") return { status: 409, cuerpo: { error: NO_RESERVADO } };
    const prestamoActivo: PrestamoActivo = { ...reserva, estado: "prestado" };
    tx.guardar(SITUACIONES, equipo.id, { ...situacion, prestamoActivo } satisfies Situacion);
    tx.guardar(PRESTAMOS, idDelPrestamo(equipo.id, reserva.numero), { equipoId: equipo.id, ...prestamoActivo } satisfies DocumentoPrestamo);
    return {
      status: 200,
      cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: reserva.persona, devolucion: reserva.devolucion },
    };
  });
}

export type ResultadoDevolucion =
  | { status: 200; cuerpo: EquipoDisponible }
  | { status: 404 | 409; cuerpo: ErrorDePrestamos };

/**
 * IT apunta la devolución de un equipo prestado, que vuelve a estar disponible, sin persona ni fecha de devolución: el
 * préstamo queda devuelto y el equipo, sin préstamo activo. Comprueba que el equipo existe (404) y, en una transacción
 * con su situación, que está prestado (409): dos devoluciones a la vez dan un 200 y un 409 (ADR 0002). El permiso de
 * IT lo comprueba antes quien llama.
 */
export async function devolverEquipo(almacen: Almacen, equipoId: string): Promise<ResultadoDevolucion> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
  return almacen.transaccion<ResultadoDevolucion>(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, equipo.id);
    const prestamo = situacion?.prestamoActivo;
    if (!situacion || !prestamo || prestamo.estado !== "prestado") return { status: 409, cuerpo: { error: NO_PRESTADO } };
    tx.guardar(SITUACIONES, equipo.id, { ...situacion, prestamoActivo: null } satisfies Situacion);
    tx.guardar(PRESTAMOS, idDelPrestamo(equipo.id, prestamo.numero), {
      equipoId: equipo.id,
      numero: prestamo.numero,
      persona: prestamo.persona,
      devolucion: prestamo.devolucion,
      estado: "devuelto",
    } satisfies DocumentoPrestamo);
    return { status: 200, cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "disponible" } };
  });
}

/** Si el valor es un texto con algo más que espacios. */
const tieneTexto = (valor: unknown): valor is string => typeof valor === "string" && valor.trim() !== "";

/**
 * La persona y la fecha de devolución de un préstamo en el mostrador, o el error que toca: faltan (sin cuerpo, o sin
 * `persona` o `devolucion`, o vacías) o la fecha no es válida (no es texto o no es un día que existe). La fecha puede
 * ser anterior a hoy: IT apunta a veces los préstamos con retraso.
 */
export function datosDelPrestamo(cuerpo: unknown): { persona: string; fecha: string } | { error: string } {
  if (!cuerpo || typeof cuerpo !== "object" || Array.isArray(cuerpo)) return { error: FALTAN_PERSONA_O_FECHA };
  const { persona, devolucion } = cuerpo as { persona?: unknown; devolucion?: unknown };
  const faltaDevolucion = devolucion === undefined || devolucion === null || (typeof devolucion === "string" && !devolucion.trim());
  if (!tieneTexto(persona) || faltaDevolucion) return { error: FALTAN_PERSONA_O_FECHA };
  if (typeof devolucion !== "string" || !esFechaQueExiste(devolucion)) return { error: FECHA_NO_VALIDA };
  return { persona: persona.trim(), fecha: devolucion };
}

export type ResultadoPrestamo =
  | { status: 201; cuerpo: EquipoPrestado }
  | { status: 400 | 404 | 409; cuerpo: ErrorDePrestamos };

/**
 * IT presta en el mostrador un equipo disponible a la persona del cuerpo hasta su fecha de devolución: es un préstamo
 * nuevo, ya en estado prestado. Comprueba los datos (400), que el equipo existe (404) y, en una transacción con su
 * situación, que está disponible (409): un préstamo y una solicitud a la vez del mismo equipo dan un 201 y un 409
 * (ADR 0002). El permiso de IT lo comprueba antes quien llama.
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, cuerpo: unknown): Promise<ResultadoPrestamo> {
  const datos = datosDelPrestamo(cuerpo);
  if ("error" in datos) return { status: 400, cuerpo: { error: datos.error } };
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
  return almacen.transaccion<ResultadoPrestamo>(async (tx) => {
    const situacion = await tx.obtener<Situacion>(SITUACIONES, equipo.id);
    if (situacion?.prestamoActivo) return { status: 409, cuerpo: { error: NO_DISPONIBLE } };
    const numero = (situacion?.ultimoNumero ?? 0) + 1;
    const prestamoActivo: PrestamoActivo = { numero, persona: datos.persona, devolucion: datos.fecha, estado: "prestado" };
    tx.guardar(SITUACIONES, equipo.id, { equipoId: equipo.id, ultimoNumero: numero, prestamoActivo } satisfies Situacion);
    tx.guardar(PRESTAMOS, idDelPrestamo(equipo.id, numero), { equipoId: equipo.id, ...prestamoActivo } satisfies DocumentoPrestamo);
    return {
      status: 201,
      cuerpo: { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: datos.persona, devolucion: datos.fecha },
    };
  });
}

/** El equipo con su estado: disponible sin préstamo activo, sin `persona` ni `devolucion`; si no, los del préstamo. */
export function equipoConEstado(equipo: { id: string; nombre: string }, situacion: Situacion | undefined): Equipo {
  const activo = situacion?.prestamoActivo;
  if (!activo) return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  return { id: equipo.id, nombre: equipo.nombre, estado: activo.estado, persona: activo.persona, devolucion: activo.devolucion };
}

/**
 * Los equipos prestados con una fecha de devolución anterior a `hoy` (el día en Madrid, AAAA-MM-DD), del más antiguo
 * al más reciente; con la misma fecha, por nombre. Uno que vence hoy aún no está vencido, y uno reservado no cuenta:
 * todavía no se lo ha llevado nadie. Un equipo con situación pero sin alta en `equipos` no sale.
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<PrestamoVencido[]> {
  const [equipos, situaciones] = await Promise.all([listarEquipos(almacen), almacen.listar<Situacion>(SITUACIONES)]);
  const nombres = new Map(equipos.map((e) => [e.id, e.nombre]));
  const vencidos: PrestamoVencido[] = [];
  for (const situacion of situaciones) {
    const activo = situacion.prestamoActivo;
    const nombre = nombres.get(situacion.equipoId);
    // Las dos fechas son AAAA-MM-DD: compararlas como texto es compararlas como fechas.
    if (!activo || activo.estado !== "prestado" || activo.devolucion >= hoy || nombre === undefined) continue;
    vencidos.push({ id: situacion.equipoId, nombre, persona: activo.persona, devolucion: activo.devolucion });
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre, "es"));
}

export type ResultadoHistorial = { status: 200; cuerpo: Prestamo[] } | { status: 404; cuerpo: ErrorDePrestamos };

/**
 * Los préstamos de un equipo, del más reciente al más antiguo por su número, con su persona, su devolución y su
 * estado. Una solicitud y su entrega son un solo préstamo: el mismo documento, que cambia de estado. Comprueba que el
 * equipo existe (404). El permiso de IT lo comprueba antes quien llama.
 */
export async function obtenerHistorial(almacen: Almacen, equipoId: string): Promise<ResultadoHistorial> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) return { status: 404, cuerpo: { error: NO_EXISTE } };
  const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
  const historial = prestamos
    .filter((p) => p.equipoId === equipo.id)
    .sort((a, b) => b.numero - a.numero)
    .map((p) => ({ persona: p.persona, devolucion: p.devolucion, estado: p.estado }));
  return { status: 200, cuerpo: historial };
}

/**
 * Todos los equipos con su estado, ordenados por nombre. Los nombres vienen de `equipos` y el estado, de las
 * situaciones de este contexto; un equipo sin situación guardada está disponible (ADR 0005).
 */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, situaciones] = await Promise.all([listarEquipos(almacen), almacen.listar<Situacion>(SITUACIONES)]);
  const porEquipo = new Map(situaciones.map((s) => [s.equipoId, s]));
  return equipos
    .map((equipo) => equipoConEstado(equipo, porEquipo.get(equipo.id)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}
