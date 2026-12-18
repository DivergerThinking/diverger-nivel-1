// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero, solo index.ts.
import { cuentasDeLista } from "../../lib/auth.js";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];

/** Colecciones del contexto, con su id delante (spec/contextos/prestamos/contexto.md). */
export const ESTADOS = "prestamos_estadosDeEquipo";
export const PRESTAMOS = "prestamos_prestamos";

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";

/** Si el correo es de una cuenta de IT: está en la lista CORREOS_IT, separada por comas, sin distinguir mayúsculas. */
export function esCuentaDeIT(email: string, correosIT: string | undefined): boolean {
  return cuentasDeLista(correosIT).has(email.trim().toLowerCase());
}

/** La fecha de hoy en Madrid, como AAAA-MM-DD. */
export function hoyEnMadrid(ahora: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid", year: "numeric", month: "2-digit", day: "2-digit" }).format(ahora);
}

/** El estado de un equipo como se guarda: uno por equipo, con el id del equipo como id del documento. */
export interface EstadoDeEquipo {
  estado: Equipo["estado"];
  persona?: string;
  devolucion?: string;
  prestamoId?: string;
}

/**
 * Los equipos del inventario con su estado. Un equipo sin estado guardado está disponible; si está reservado o prestado,
 * lleva la persona y la fecha de devolución.
 */
export async function listarEquiposConEstado(almacen: Almacen): Promise<Equipo[]> {
  const equipos = await listarEquipos(almacen);
  const estados = await Promise.all(equipos.map((e) => almacen.obtener<EstadoDeEquipo>(ESTADOS, e.id)));
  return equipos.map(({ id, nombre }, i) => {
    const estado = estados[i];
    if (!estado || estado.estado === "disponible") return { id, nombre, estado: "disponible" };
    return {
      id,
      nombre,
      estado: estado.estado,
      ...(estado.persona !== undefined ? { persona: estado.persona } : {}),
      ...(estado.devolucion !== undefined ? { devolucion: estado.devolucion } : {}),
    };
  });
}

/**
 * Los préstamos vencidos: equipos prestados con la fecha de devolución anterior a hoy, del más antiguo al más reciente.
 * Los reservados no vencen.
 */
export async function listarVencidos(almacen: Almacen, hoy: string): Promise<Vencido[]> {
  const equipos = await listarEquiposConEstado(almacen);
  const vencidos: Vencido[] = [];
  for (const { id, nombre, estado, persona, devolucion } of equipos) {
    if (estado === "prestado" && persona !== undefined && devolucion !== undefined && devolucion < hoy) {
      vencidos.push({ id, nombre, persona, devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion) || a.nombre.localeCompare(b.nombre, "es"));
}
