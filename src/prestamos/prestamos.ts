// Lógica interna del contexto «prestamos»: los demás contextos no pueden importar este fichero.
import type { Persona } from "../../lib/auth.js";
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarEquiposDados } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];

export const SIN_SESION = "Inicia sesión con Google.";
export const SOLO_IT = "Solo IT puede hacer esto.";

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
