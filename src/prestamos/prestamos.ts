// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";

export type EstadoEquipo = "disponible" | "reservado" | "prestado";

export interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: EstadoEquipo;
  persona?: string;
  devolucion?: string;
}

/** Documento de la colección estadosEquipo: uno por equipo, con id el del equipo. */
interface DocumentoEstado {
  estado: EstadoEquipo;
  persona?: string;
  devolucion?: string;
}

const ESTADOS = "estadosEquipo";
const HISTORIAL = "historialPrestamos";

export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

let ultimaAlta = 0;

/** La fecha de alta de una línea del historial: crece siempre, aunque dos líneas se escriban en el mismo milisegundo. */
function marcaDeAlta(): string {
  ultimaAlta = Math.max(Date.now(), ultimaAlta + 1);
  return new Date(ultimaAlta).toISOString();
}

/** El día de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(ahora);
}

/** Si el texto es una fecha AAAA-MM-DD que existe. */
export function esFechaReal(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/**
 * Reserva un equipo disponible a nombre de la persona hasta la fecha de devolución. El estado y la línea del historial
 * se escriben en una sola transacción: de dos peticiones a la vez sobre el mismo equipo, una recibe 409.
 */
export async function solicitarEquipo(
  almacen: Almacen,
  id: string,
  persona: string,
  devolucion: unknown,
  hoy: string,
): Promise<EquipoConEstado> {
  if (devolucion === undefined || devolucion === null || devolucion === "") {
    throw new ErrorDePrestamos(400, "Falta la fecha de devolución");
  }
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) {
    throw new ErrorDePrestamos(400, "La fecha de devolución no es válida");
  }
  if (devolucion < hoy) throw new ErrorDePrestamos(400, "La fecha de devolución ya ha pasado");
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  return almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, id);
    if (actual && actual.estado !== "disponible") throw new ErrorDePrestamos(409, "El equipo no está disponible");
    const documento: DocumentoEstado = { estado: "reservado", persona, devolucion };
    tx.guardar(ESTADOS, id, documento);
    tx.guardar(HISTORIAL, randomUUID(), { equipo: id, persona, devolucion, estado: "reservado", alta: marcaDeAlta() });
    return { id: equipo.id, nombre: equipo.nombre, estado: "reservado", persona, devolucion };
  });
}

/**
 * Entrega un equipo reservado: pasa a prestado con la misma persona y fecha. El estado y la línea del historial se
 * escriben en una sola transacción.
 */
export async function entregarEquipo(almacen: Almacen, id: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  return almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, id);
    if (actual?.estado !== "reservado" || actual.persona === undefined || actual.devolucion === undefined) {
      throw new ErrorDePrestamos(409, "El equipo no está reservado");
    }
    const { persona, devolucion } = actual;
    tx.guardar(ESTADOS, id, { estado: "prestado", persona, devolucion } satisfies DocumentoEstado);
    tx.guardar(HISTORIAL, randomUUID(), { equipo: id, persona, devolucion, estado: "prestado", alta: marcaDeAlta() });
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona, devolucion };
  });
}

/**
 * Apunta la devolución de un equipo prestado: vuelve a estar disponible, sin persona ni fecha. El estado y la línea
 * «devuelto» del historial se escriben en una sola transacción.
 */
export async function devolverEquipo(almacen: Almacen, id: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  return almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, id);
    if (actual?.estado !== "prestado") throw new ErrorDePrestamos(409, "El equipo no está prestado");
    tx.guardar(ESTADOS, id, { estado: "disponible" } satisfies DocumentoEstado);
    tx.guardar(HISTORIAL, randomUUID(), {
      equipo: id,
      persona: actual.persona,
      devolucion: actual.devolucion,
      estado: "devuelto",
      alta: marcaDeAlta(),
    });
    return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
  });
}

/**
 * Presta en el mostrador un equipo disponible a la persona hasta la fecha de devolución, que puede ser anterior a hoy.
 * El estado y la línea del historial se escriben en una sola transacción: de dos peticiones a la vez sobre el mismo
 * equipo (solicitudes o préstamos), una recibe 409.
 */
export async function prestarEquipo(almacen: Almacen, id: string, persona: unknown, devolucion: unknown): Promise<EquipoConEstado> {
  if (typeof persona !== "string" || persona.trim() === "" || devolucion === undefined || devolucion === null || devolucion === "") {
    throw new ErrorDePrestamos(400, "Faltan la persona o la fecha de devolución");
  }
  if (typeof devolucion !== "string" || !esFechaReal(devolucion)) {
    throw new ErrorDePrestamos(400, "La fecha de devolución no es válida");
  }
  const quien = persona.trim();
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  return almacen.transaccion(async (tx) => {
    const actual = await tx.obtener<DocumentoEstado>(ESTADOS, id);
    if (actual && actual.estado !== "disponible") throw new ErrorDePrestamos(409, "El equipo no está disponible");
    tx.guardar(ESTADOS, id, { estado: "prestado", persona: quien, devolucion } satisfies DocumentoEstado);
    tx.guardar(HISTORIAL, randomUUID(), { equipo: id, persona: quien, devolucion, estado: "prestado", alta: marcaDeAlta() });
    return { id: equipo.id, nombre: equipo.nombre, estado: "prestado", persona: quien, devolucion };
  });
}

export interface PrestamoVencido {
  id: string;
  nombre: string;
  persona: string;
  devolucion: string;
}

/**
 * Los préstamos vencidos: equipos prestados cuya fecha de devolución es anterior a hoy, del más antiguo al más
 * reciente. Un equipo reservado no cuenta, y el día de la devolución todavía no está vencido.
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<PrestamoVencido[]> {
  const equipos = await listarEquiposConEstado(almacen);
  return equipos
    .flatMap((e): PrestamoVencido[] =>
      e.estado === "prestado" && e.persona !== undefined && e.devolucion !== undefined && e.devolucion < hoy
        ? [{ id: e.id, nombre: e.nombre, persona: e.persona, devolucion: e.devolucion }]
        : [],
    )
    .sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre));
}

export interface LineaHistorial {
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado" | "devuelto";
}

interface DocumentoHistorial extends LineaHistorial {
  equipo: string;
  alta: string;
}

/** El historial de un equipo, del más reciente al más antiguo; 404 si el equipo no existe. */
export async function listarHistorial(almacen: Almacen, id: string): Promise<LineaHistorial[]> {
  if (!(await obtenerEquipo(almacen, id))) throw new ErrorDePrestamos(404, "No existe el equipo");
  const lineas = await almacen.listar<DocumentoHistorial>(HISTORIAL);
  return lineas
    .filter((linea) => linea.equipo === id)
    .sort((a, b) => b.alta.localeCompare(a.alta))
    .map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }));
}

/** Los equipos con su estado; un equipo sin documento de estado está disponible. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo): Promise<EquipoConEstado> => {
      const documento = await almacen.obtener<DocumentoEstado>(ESTADOS, equipo.id);
      if (!documento || documento.estado === "disponible") return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return {
        id: equipo.id,
        nombre: equipo.nombre,
        estado: documento.estado,
        ...(documento.persona !== undefined ? { persona: documento.persona } : {}),
        ...(documento.devolucion !== undefined ? { devolucion: documento.devolucion } : {}),
      };
    }),
  );
}
