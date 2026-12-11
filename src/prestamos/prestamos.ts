// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Persona } from "../../lib/auth.js";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarEquiposDados, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
export type EntradaHistorial = components["schemas"]["EntradaHistorial"];

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";
export const NO_EXISTE = "No existe el equipo";
export const NO_DISPONIBLE = "El equipo no está disponible";
export const FALTA_LA_DEVOLUCION = "Falta la fecha de devolución";
export const DEVOLUCION_NO_VALIDA = "La fecha de devolución no es válida";
export const DEVOLUCION_PASADA = "La fecha de devolución ya ha pasado";
export const NO_RESERVADO = "El equipo no está reservado";
export const NO_PRESTADO = "El equipo no está prestado";
export const FALTAN_PERSONA_O_DEVOLUCION = "Faltan la persona o la fecha de devolución";

/** Un error de una operación de préstamos, con el código HTTP y el mensaje del contrato. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** Las cuentas de IT de CORREOS_IT, separadas por comas, en minúsculas y sin espacios. */
export function correosDeIT(valor: string | undefined): Set<string> {
  return new Set(
    (valor ?? "")
      .split(",")
      .map((correo) => correo.trim().toLowerCase())
      .filter((correo) => correo !== ""),
  );
}

/** Si el correo es de una cuenta de IT; dos correos son el mismo aunque cambien las mayúsculas. */
export function esDeIT(correo: string, correosIT: Set<string>): boolean {
  return correosIT.has(correo.trim().toLowerCase());
}

/**
 * Por qué no puede hacer una operación «Solo IT» la persona de la sesión: 401 sin sesión, 403 si su correo no está en
 * CORREOS_IT. null si es de IT (HU-ACC-02).
 */
export function sinPermisoDeIT(persona: Persona | null, valorCorreosIT: string | undefined): { status: 401 | 403; error: string } | null {
  if (!persona) return { status: 401, error: SIN_SESION };
  if (!esDeIT(persona.email, correosDeIT(valorCorreosIT))) return { status: 403, error: SOLO_IT };
  return null;
}

/** El día de hoy en Madrid, como texto AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

const PRESTAMOS = "prestamos_prestamos";
const OCUPACIONES = "prestamos_ocupaciones";

/** Un préstamo, como se guarda en prestamos_prestamos. */
export interface Prestamo {
  id: string;
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

/** El préstamo activo de un equipo, como se guarda en prestamos_ocupaciones con id el del equipo. */
export interface Ocupacion {
  prestamoId: string;
}

/**
 * Todos los equipos dados de alta con su estado: disponible sin ocupación; si no, el estado de su préstamo activo con
 * su persona y su fecha de devolución. Ordenados por nombre.
 */
export async function listarEquipos(almacen: Almacen): Promise<EquipoConEstado[]> {
  const [equipos, ocupaciones, prestamos] = await Promise.all([
    listarEquiposDados(almacen),
    almacen.listar<Ocupacion>(OCUPACIONES),
    almacen.listar<Prestamo>(PRESTAMOS),
  ]);
  const activos = new Set(ocupaciones.map((o) => o.prestamoId));
  const prestamoDe = new Map<string, Prestamo>();
  for (const prestamo of prestamos) {
    if (activos.has(prestamo.id)) prestamoDe.set(prestamo.equipoId, prestamo);
  }
  return equipos
    .map(({ id, nombre }): EquipoConEstado => {
      const prestamo = prestamoDe.get(id);
      if (!prestamo || prestamo.estado === "devuelto") return { id, nombre, estado: "disponible" };
      return { id, nombre, estado: prestamo.estado, persona: prestamo.persona, devolucion: prestamo.devolucion };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/** Si el texto es un día que existe, escrito AAAA-MM-DD: 2026-02-30 no lo es. */
export function esFechaValida(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/**
 * La fecha de devolución del cuerpo de una solicitud, o el error 400 del contrato (HU-PRE-05): «Falta la fecha de
 * devolución» si falta, «La fecha de devolución no es válida» si no es un día que existe y «La fecha de devolución ya ha
 * pasado» si es anterior a hoy, el día en Madrid (AAAA-MM-DD). Hoy mismo vale.
 */
export function devolucionDe(cuerpo: unknown, hoy: string): string {
  const devolucion = cuerpo && typeof cuerpo === "object" ? (cuerpo as { devolucion?: unknown }).devolucion : undefined;
  if (devolucion === undefined || devolucion === null || devolucion === "") throw new ErrorDePrestamos(400, FALTA_LA_DEVOLUCION);
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  if (devolucion < hoy) throw new ErrorDePrestamos(400, DEVOLUCION_PASADA);
  return devolucion;
}

/**
 * La persona y la fecha de devolución del cuerpo de un préstamo de mostrador (HU-PRE-03), o el error 400 del contrato:
 * «Faltan la persona o la fecha de devolución» si falta alguna y «La fecha de devolución no es válida» si no es un día
 * que existe. La fecha puede ser anterior a hoy: IT apunta a veces los préstamos con retraso.
 */
export function prestamoMostradorDe(cuerpo: unknown): { persona: string; devolucion: string } {
  const datos = cuerpo && typeof cuerpo === "object" ? (cuerpo as { persona?: unknown; devolucion?: unknown }) : {};
  const persona = typeof datos.persona === "string" ? datos.persona.trim() : "";
  const { devolucion } = datos;
  if (persona === "" || devolucion === undefined || devolucion === null || devolucion === "") {
    throw new ErrorDePrestamos(400, FALTAN_PERSONA_O_DEVOLUCION);
  }
  if (typeof devolucion !== "string" || !esFechaValida(devolucion)) throw new ErrorDePrestamos(400, DEVOLUCION_NO_VALIDA);
  return { persona, devolucion };
}

/**
 * Ocupa un equipo disponible con un préstamo nuevo en el estado indicado. En una transacción lee la ocupación del equipo
 * y, si no tiene un préstamo activo, guarda el préstamo y la ocupación: así dos peticiones a la vez (solicitudes o
 * préstamos de mostrador) no lo ocupan dos veces. 404 si el equipo no está dado de alta; 409 si está reservado o prestado.
 */
async function ocuparEquipo(
  almacen: Almacen,
  equipoId: string,
  persona: string,
  devolucion: string,
  estado: "reservado" | "prestado",
): Promise<EquipoConEstado> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, equipoId);
    if (ocupacion) {
      const activo = await tx.obtener<Prestamo>(PRESTAMOS, ocupacion.prestamoId);
      if (activo && activo.estado !== "devuelto") throw new ErrorDePrestamos(409, NO_DISPONIBLE);
    }
    const prestamo: Prestamo = {
      id: randomUUID(),
      equipoId,
      persona,
      devolucion,
      estado,
      creado: new Date().toISOString(),
    };
    tx.guardar(PRESTAMOS, prestamo.id, prestamo);
    tx.guardar(OCUPACIONES, equipoId, { prestamoId: prestamo.id } satisfies Ocupacion);
    return { id: equipo.id, nombre: equipo.nombre, estado, persona, devolucion };
  });
}

/** Reserva un equipo disponible a nombre de quien lo pide (HU-PRE-01). 404 si no existe; 409 si no está disponible. */
export async function pedirEquipo(almacen: Almacen, equipoId: string, persona: string, devolucion: string): Promise<EquipoConEstado> {
  return ocuparEquipo(almacen, equipoId, persona, devolucion, "reservado");
}

/**
 * Presta en el mostrador un equipo disponible a la persona indicada, sin solicitud previa (HU-PRE-03). 404 si no existe;
 * 409 si está reservado o prestado, también si llega a la vez que una solicitud del mismo equipo.
 */
export async function prestarEquipo(almacen: Almacen, equipoId: string, persona: string, devolucion: string): Promise<EquipoConEstado> {
  return ocuparEquipo(almacen, equipoId, persona, devolucion, "prestado");
}

/**
 * Entrega un equipo reservado (HU-PRE-02): su préstamo activo pasa a prestado con la misma persona y fecha de devolución
 * de la solicitud. En una transacción, para que no se entregue a la vez que cambia de estado. 404 si el equipo no está
 * dado de alta; 409 si no tiene una reserva activa.
 */
export async function entregarEquipo(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, equipoId);
    const activo = ocupacion ? await tx.obtener<Prestamo>(PRESTAMOS, ocupacion.prestamoId) : undefined;
    if (!activo || activo.estado !== "reservado") throw new ErrorDePrestamos(409, NO_RESERVADO);
    tx.guardar(PRESTAMOS, activo.id, { ...activo, estado: "prestado" } satisfies Prestamo);
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: activo.persona, devolucion: activo.devolucion };
  });
}

/**
 * Apunta la devolución de un equipo prestado (HU-PRE-04): su préstamo activo pasa a devuelto, y se queda para el
 * historial, y el equipo deja de estar ocupado, así que vuelve a disponible sin persona ni fecha de devolución. En una
 * transacción, para que no se devuelva a la vez que cambia de estado. 404 si el equipo no está dado de alta; 409 si no
 * tiene un préstamo activo prestado (está disponible o solo reservado).
 */
export async function devolverEquipo(almacen: Almacen, equipoId: string): Promise<EquipoConEstado> {
  return almacen.transaccion(async (tx) => {
    const equipo = await obtenerEquipo(tx, equipoId);
    if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, equipoId);
    const activo = ocupacion ? await tx.obtener<Prestamo>(PRESTAMOS, ocupacion.prestamoId) : undefined;
    if (!activo || activo.estado !== "prestado") throw new ErrorDePrestamos(409, NO_PRESTADO);
    tx.guardar(PRESTAMOS, activo.id, { ...activo, estado: "devuelto" } satisfies Prestamo);
    tx.borrar(OCUPACIONES, equipoId);
    return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  });
}

/** Los préstamos `prestado` con fecha de devolución anterior a hoy, del más antiguo al más reciente. */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const [equipos, prestamos] = await Promise.all([listarEquiposDados(almacen), almacen.listar<Prestamo>(PRESTAMOS)]);
  const nombreDe = new Map(equipos.map(({ id, nombre }) => [id, nombre]));
  const vencidos: Vencido[] = [];
  for (const prestamo of prestamos) {
    const nombre = nombreDe.get(prestamo.equipoId);
    if (prestamo.estado !== "prestado" || prestamo.devolucion >= hoy || nombre === undefined) continue;
    vencidos.push({ id: prestamo.equipoId, nombre, persona: prestamo.persona, devolucion: prestamo.devolucion });
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * El historial de un equipo (HU-SEG-02): todos sus préstamos, del más reciente al más antiguo según cuándo se crearon,
 * con la persona, la fecha de devolución y el estado. Si dos se crearon en el mismo instante, el activo va antes que el
 * devuelto: solo se ocupa un equipo después de devolverlo. 404 si el equipo no está dado de alta.
 */
export async function verHistorial(almacen: Almacen, equipoId: string): Promise<EntradaHistorial[]> {
  const equipo = await obtenerEquipo(almacen, equipoId);
  if (!equipo) throw new ErrorDePrestamos(404, NO_EXISTE);
  const prestamos = (await almacen.listar<Prestamo>(PRESTAMOS)).filter((prestamo) => prestamo.equipoId === equipoId);
  const activo = (prestamo: Prestamo) => (prestamo.estado === "devuelto" ? 0 : 1);
  return prestamos
    .sort((a, b) => b.creado.localeCompare(a.creado) || activo(b) - activo(a))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}
