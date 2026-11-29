// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarEquiposDados, obtenerEquipo } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type PrestamoVencido = components["schemas"]["PrestamoVencido"];

/** Una ocupación como se guarda: un documento por equipo reservado o prestado, con el id del equipo. */
export interface Ocupacion {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
  prestamoId: string;
}

export const OCUPACIONES = "prestamos_ocupaciones";

export const MENSAJE_SOLO_IT = "Solo IT puede hacer esto.";
export const MENSAJE_NO_EXISTE = "No existe el equipo";
export const MENSAJE_NO_RESERVADO = "El equipo no está reservado";
export const MENSAJE_NO_PRESTADO = "El equipo no está prestado";

export type ResultadoEquipo = { ok: true; equipo: Equipo } | { ok: false; status: 404 | 409; error: string };

/** Entrega un equipo reservado: pasa a prestado con la misma persona y devolución. */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<ResultadoEquipo> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  return almacen.transaccion<ResultadoEquipo>(async (tx) => {
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, id);
    if (ocupacion?.estado !== "reservado") return { ok: false, status: 409, error: MENSAJE_NO_RESERVADO };
    const prestamo = await tx.obtener<Prestamo>(PRESTAMOS, ocupacion.prestamoId);
    tx.guardar(OCUPACIONES, id, { ...ocupacion, estado: "prestado" } satisfies Ocupacion);
    if (prestamo) tx.guardar(PRESTAMOS, ocupacion.prestamoId, { ...prestamo, estado: "prestado" } satisfies Prestamo);
    return {
      ok: true,
      equipo: { id, nombre: existente.nombre, estado: "prestado", persona: ocupacion.persona, devolucion: ocupacion.devolucion },
    };
  });
}

/** Apunta la devolución de un equipo prestado: queda disponible, sin persona ni devolución. */
export async function devolverEquipo(almacen: Almacen, id: string): Promise<ResultadoEquipo> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  return almacen.transaccion<ResultadoEquipo>(async (tx) => {
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, id);
    if (ocupacion?.estado !== "prestado") return { ok: false, status: 409, error: MENSAJE_NO_PRESTADO };
    const prestamo = await tx.obtener<Prestamo>(PRESTAMOS, ocupacion.prestamoId);
    tx.borrar(OCUPACIONES, id);
    if (prestamo) tx.guardar(PRESTAMOS, ocupacion.prestamoId, { ...prestamo, estado: "devuelto" } satisfies Prestamo);
    return { ok: true, equipo: { id, nombre: existente.nombre, estado: "disponible" } };
  });
}

export type PrestamoDelHistorial = components["schemas"]["PrestamoDelHistorial"];

export type ResultadoHistorial = { ok: true; historial: PrestamoDelHistorial[] } | { ok: false; status: 404; error: string };

/** El historial de un equipo, del préstamo más reciente al más antiguo; el que está en curso va el primero. */
export async function listarHistorial(almacen: Almacen, id: string): Promise<ResultadoHistorial> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  const [ocupacion, todos] = await Promise.all([almacen.obtener<Ocupacion>(OCUPACIONES, id), almacen.listar<Prestamo>(PRESTAMOS)]);
  // Del último guardado al primero, para que a igual fecha de creación gane el más reciente.
  const delEquipo = todos.filter((prestamo) => prestamo.equipoId === id).reverse();
  const enCurso = delEquipo.filter((prestamo) => prestamo.estado !== "devuelto");
  const devueltos = delEquipo.filter((prestamo) => prestamo.estado === "devuelto").sort((a, b) => b.creado.localeCompare(a.creado));
  const actuales: Pick<Prestamo, "persona" | "devolucion" | "estado">[] = ocupacion
    ? [enCurso[0] ? { ...enCurso[0], estado: ocupacion.estado } : ocupacion]
    : enCurso.slice(0, 1);
  const historial = [...actuales, ...devueltos].map(({ persona, devolucion, estado }): PrestamoDelHistorial => ({ persona, devolucion, estado }));
  return { ok: true, historial };
}

/** Hoy en Madrid como AAAA-MM-DD. */
export function hoy(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

export const PRESTAMOS = "prestamos_prestamos";

export const MENSAJE_NO_DISPONIBLE = "El equipo no está disponible";
export const MENSAJE_FALTA_DEVOLUCION = "Falta la fecha de devolución";
export const MENSAJE_DEVOLUCION_NO_VALIDA = "La fecha de devolución no es válida";
export const MENSAJE_DEVOLUCION_PASADA = "La fecha de devolución ya ha pasado";

/** Un préstamo del historial como se guarda. */
export interface Prestamo {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
  creado: string;
}

export type ResultadoSolicitud = { ok: true; equipo: Equipo } | { ok: false; status: 400 | 404 | 409; error: string };

/** Si el texto es una fecha AAAA-MM-DD que existe. */
function esFechaReal(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const fecha = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === texto;
}

/** Reserva un equipo disponible a nombre de la persona, hasta la fecha de devolución; `ahora` es el reloj. */
export async function solicitarEquipo(
  almacen: Almacen,
  id: string,
  persona: string,
  devolucion: unknown,
  ahora: Date = new Date(),
): Promise<ResultadoSolicitud> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  if (devolucion === undefined || devolucion === null || devolucion === "") {
    return { ok: false, status: 400, error: MENSAJE_FALTA_DEVOLUCION };
  }
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) {
    return { ok: false, status: 400, error: MENSAJE_DEVOLUCION_NO_VALIDA };
  }
  if (devolucion < hoy(ahora)) return { ok: false, status: 400, error: MENSAJE_DEVOLUCION_PASADA };
  return almacen.transaccion<ResultadoSolicitud>(async (tx) => {
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, id);
    if (ocupacion) return { ok: false, status: 409, error: MENSAJE_NO_DISPONIBLE };
    const prestamoId = randomUUID();
    tx.guardar(OCUPACIONES, id, { equipoId: id, persona, devolucion, estado: "reservado", prestamoId } satisfies Ocupacion);
    tx.guardar(PRESTAMOS, prestamoId, {
      equipoId: id,
      persona,
      devolucion,
      estado: "reservado",
      creado: ahora.toISOString(),
    } satisfies Prestamo);
    return { ok: true, equipo: { id, nombre: existente.nombre, estado: "reservado", persona, devolucion } };
  });
}
export const MENSAJE_FALTAN_DATOS = "Faltan la persona o la fecha de devolución";

function falta(valor: unknown): boolean {
  return valor === undefined || valor === null || valor === "";
}

/** Presta en el mostrador un equipo disponible: queda prestado a la persona, aunque la devolución ya haya pasado. */
export async function prestarEquipo(
  almacen: Almacen,
  id: string,
  persona: unknown,
  devolucion: unknown,
  ahora: Date = new Date(),
): Promise<ResultadoSolicitud> {
  const existente = await obtenerEquipo(almacen, id);
  if (!existente) return { ok: false, status: 404, error: MENSAJE_NO_EXISTE };
  if (falta(persona) || falta(devolucion)) return { ok: false, status: 400, error: MENSAJE_FALTAN_DATOS };
  if (typeof persona !== "string" || typeof devolucion !== "string" || !esFechaReal(devolucion)) {
    return { ok: false, status: 400, error: MENSAJE_DEVOLUCION_NO_VALIDA };
  }
  return almacen.transaccion<ResultadoSolicitud>(async (tx) => {
    const ocupacion = await tx.obtener<Ocupacion>(OCUPACIONES, id);
    if (ocupacion) return { ok: false, status: 409, error: MENSAJE_NO_DISPONIBLE };
    const prestamoId = randomUUID();
    tx.guardar(OCUPACIONES, id, { equipoId: id, persona, devolucion, estado: "prestado", prestamoId } satisfies Ocupacion);
    tx.guardar(PRESTAMOS, prestamoId, {
      equipoId: id,
      persona,
      devolucion,
      estado: "prestado",
      creado: ahora.toISOString(),
    } satisfies Prestamo);
    return { ok: true, equipo: { id, nombre: existente.nombre, estado: "prestado", persona, devolucion } };
  });
}

/** Los equipos prestados con la devolución anterior a hoy, del más antiguo al más reciente. */
export async function listarVencidos(almacen: Almacen, fecha: string = hoy()): Promise<PrestamoVencido[]> {
  const equipos = await listarEquiposConEstado(almacen);
  return equipos
    .flatMap(({ id, nombre, estado, persona, devolucion }): PrestamoVencido[] =>
      estado === "prestado" && persona !== undefined && devolucion !== undefined && devolucion < fecha
        ? [{ id, nombre, persona, devolucion }]
        : [],
    )
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}

/** Los equipos con su estado; `persona` y `devolucion` solo si están reservados o prestados. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const [equipos, ocupaciones] = await Promise.all([listarEquiposDados(almacen), almacen.listar<Ocupacion>(OCUPACIONES)]);
  const ocupacionDe = new Map(ocupaciones.map((ocupacion) => [ocupacion.equipoId, ocupacion]));
  return equipos.map(({ id, nombre }): Equipo => {
    const ocupacion = ocupacionDe.get(id);
    return ocupacion
      ? { id, nombre, estado: ocupacion.estado, persona: ocupacion.persona, devolucion: ocupacion.devolucion }
      : { id, nombre, estado: "disponible" };
  });
}
