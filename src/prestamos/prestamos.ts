// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero, solo su index.ts.
import { listarEquipos as listarEquiposDelInventario } from "../equipos/index.js";
import { cuentasDeLista } from "../../lib/auth.js";
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type EstadoDelEquipo = Equipo["estado"];
export type Vencido = components["schemas"]["Vencido"];

/** El reloj que reciben las reglas de fecha, para que los tests no dependan del día. */
export type Reloj = () => Date;

/**
 * El Estado del equipo guardado (spec/contextos/prestamos/contexto.md): uno por equipo, con id el del equipo. Un equipo
 * sin estado guardado está disponible.
 */
export interface DocumentoEstadoEquipo {
  equipoId: string;
  estado: EstadoDelEquipo;
  persona?: string;
  devolucion?: string;
  prestamoId?: string;
}

/** Colecciones del contexto (spec/contextos/prestamos/contexto.md). */
export const ESTADOS = "estadosEquipo";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";

/**
 * Si el correo es de una Cuenta de IT: está en la lista CORREOS_IT, separada por comas, sin distinguir mayúsculas ni
 * espacios alrededor.
 */
export function esCuentaDeIt(email: string | undefined, correosIt: string | undefined): boolean {
  return Boolean(email) && cuentasDeLista(correosIt).has((email ?? "").trim().toLowerCase());
}

/** El día de ese momento en Madrid, como AAAA-MM-DD. */
export function diaEnMadrid(momento: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(momento);
}

/** El equipo como lo responde la API: con persona y devolución solo si está reservado o prestado. */
function equipoConEstado(id: string, nombre: string, guardado: DocumentoEstadoEquipo | undefined): Equipo {
  if (!guardado || guardado.estado === "disponible") return { id, nombre, estado: "disponible" };
  const equipo: Equipo = { id, nombre, estado: guardado.estado };
  if (guardado.persona !== undefined) equipo.persona = guardado.persona;
  if (guardado.devolucion !== undefined) equipo.devolucion = guardado.devolucion;
  return equipo;
}

/** Todos los equipos del inventario con su estado, ordenados por nombre. */
export async function listarEquiposConEstado(almacen: Pick<Almacen, "listar">): Promise<Equipo[]> {
  const [equipos, estados] = await Promise.all([
    listarEquiposDelInventario(almacen),
    almacen.listar<DocumentoEstadoEquipo>(ESTADOS),
  ]);
  const porEquipo = new Map(estados.map((e) => [e.equipoId, e]));
  return equipos
    .map(({ id, nombre }) => equipoConEstado(id, nombre, porEquipo.get(id)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

/**
 * Los Préstamos vencidos: los equipos prestados con fecha de devolución anterior a hoy en Madrid, del más antiguo al más
 * reciente.
 */
export async function listarVencidos(almacen: Pick<Almacen, "listar">, reloj: Reloj): Promise<Vencido[]> {
  const hoy = diaEnMadrid(reloj());
  const vencidos: Vencido[] = [];
  for (const equipo of await listarEquiposConEstado(almacen)) {
    if (equipo.estado === "prestado" && equipo.persona !== undefined && equipo.devolucion !== undefined && equipo.devolucion < hoy) {
      vencidos.push({ id: equipo.id, nombre: equipo.nombre, persona: equipo.persona, devolucion: equipo.devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre, "es"));
}
