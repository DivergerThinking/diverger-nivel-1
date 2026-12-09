// Lógica interna del contexto «equipos»: los datos de los equipos y su nombre único (ADR 0002). Los demás contextos
// no pueden importar este fichero: lo que usan sale por index.ts.
import { randomUUID } from "node:crypto";
import type { Almacen } from "../../lib/datos.js";

export interface Equipo {
  id: string;
  nombre: string;
}

export type ResultadoAlta = { ok: true; equipo: Equipo } | { ok: false; motivo: "nombre-repetido" };

const EQUIPOS = "equipos_equipos";
const NOMBRES = "equipos_nombresEquipo";

/** El nombre sin espacios extremos y en minúsculas: dos equipos no pueden compartirlo. */
export function normalizarNombre(nombre: string): string {
  return nombre.trim().toLowerCase();
}

/**
 * Da de alta un equipo disponible. El nombre se guarda sin espacios extremos. En una misma transacción se crea el
 * documento del nombre normalizado, cuyo id garantiza la unicidad aunque lleguen altas a la vez (ADR 0002).
 */
export function crearEquipo(almacen: Almacen, nombre: string): Promise<ResultadoAlta> {
  const equipo: Equipo = { id: randomUUID(), nombre: nombre.trim() };
  const clave = normalizarNombre(nombre);
  return almacen.transaccion<ResultadoAlta>(async (tx) => {
    if (await tx.obtener(NOMBRES, clave)) return { ok: false, motivo: "nombre-repetido" };
    tx.guardar(EQUIPOS, equipo.id, equipo);
    tx.guardar(NOMBRES, clave, { equipoId: equipo.id });
    return { ok: true, equipo };
  });
}

/** Todos los equipos dados de alta, en cualquier orden. */
export function listarEquipos(almacen: Almacen): Promise<Equipo[]> {
  return almacen.listar<Equipo>(EQUIPOS);
}

/** El equipo con ese id, o undefined si no existe. */
export function obtenerEquipo(almacen: Almacen, id: string): Promise<Equipo | undefined> {
  return almacen.obtener<Equipo>(EQUIPOS, id);
}
