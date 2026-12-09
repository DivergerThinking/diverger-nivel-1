// Lógica interna del contexto: los demás contextos no pueden importar este fichero (ADR 0002 y contexto.md).
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo } from "../equipos/index.js";

export type Estado = "disponible" | "reservado" | "prestado";

/** Quién tiene un equipo que no está disponible, y hasta cuándo. Un documento por equipo, con el id del equipo. */
export interface Situacion {
  estado: "reservado" | "prestado";
  persona: string;
  devolucion: string;
}

export interface EquipoConEstado {
  id: string;
  nombre: string;
  estado: Estado;
  persona?: string;
  devolucion?: string;
}

/** El error de una regla del contexto, con el código y el mensaje que devuelve la API. */
export class ErrorDePrestamos extends Error {
  constructor(
    readonly status: number,
    mensaje: string,
  ) {
    super(mensaje);
    this.name = "ErrorDePrestamos";
  }
}

/** La colección del contexto, como la describe spec/contextos/prestamos/contexto.md. */
const SITUACIONES = "prestamos_equipos";

/** Los equipos dados de alta con su estado: disponible si no tienen situación, y si la tienen, su persona y devolución. */
export async function listarEquiposConEstado(almacen: Almacen): Promise<EquipoConEstado[]> {
  const equipos = await listarEquipos(almacen);
  return Promise.all(
    equipos.map(async (equipo): Promise<EquipoConEstado> => {
      const situacion = await almacen.obtener<Situacion>(SITUACIONES, equipo.id);
      if (!situacion) return { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return {
        id: equipo.id,
        nombre: equipo.nombre,
        estado: situacion.estado,
        persona: situacion.persona,
        devolucion: situacion.devolucion,
      };
    }),
  );
}

/**
 * Pide un equipo libre: queda reservado a nombre de la persona hasta que IT lo entrega. La comprobación de que está libre
 * y la reserva van en la misma transacción, así que dos peticiones a la vez no salen bien las dos (ADR 0001).
 */
export async function solicitarEquipo(almacen: Almacen, id: string, persona: string, devolucion: string): Promise<EquipoConEstado> {
  const equipo = await obtenerEquipo(almacen, id);
  if (!equipo) throw new ErrorDePrestamos(404, "No existe el equipo");
  const situacion: Situacion = { estado: "reservado", persona, devolucion };
  await almacen.transaccion(async (tx) => {
    if (await tx.obtener(SITUACIONES, id)) throw new ErrorDePrestamos(409, "El equipo no está disponible");
    tx.guardar(SITUACIONES, id, situacion);
  });
  return { id, nombre: equipo.nombre, ...situacion };
}
