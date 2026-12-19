// Lógica interna del contexto «prestamos»: el estado de cada equipo según su préstamo activo (HU-ACC-01, HU-INV-02) y
// los préstamos vencidos, solo de IT (HU-ACC-02). Los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { esCuentaDeIT, listarEquipos, SOLO_IT } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type EquipoConEstado = components["schemas"]["Equipo"];
export type Vencido = components["schemas"]["Vencido"];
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
