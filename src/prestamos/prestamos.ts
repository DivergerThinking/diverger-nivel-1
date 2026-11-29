// Lógica interna del contexto: los demás contextos no pueden importar este fichero.
import type { Almacen } from "../../lib/datos.js";
import { listarEquipos as listarEquiposDados } from "../equipos/index.js";
import type { components } from "./api.gen.js";

export type Equipo = components["schemas"]["Equipo"];

/** Una ocupación como se guarda: un documento por equipo reservado o prestado, con el id del equipo. */
export interface Ocupacion {
  equipoId: string;
  persona: string;
  devolucion: string;
  estado: "reservado" | "prestado";
  prestamoId: string;
}

export const OCUPACIONES = "prestamos_ocupaciones";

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
