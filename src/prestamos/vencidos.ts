// Los préstamos vencidos (solo IT): los equipos prestados con la devolución anterior a hoy en Madrid, del más antiguo al
// más reciente. Los reservados no cuentan: aún no se han entregado. La pantalla de gestión de préstamos también usa esta
// ruta para saber si la persona es de IT.
import type { Almacen } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { listarEquipos } from "./equipos.js";
import { hoyEnMadrid } from "./fechas.js";

export type Vencido = components["schemas"]["Vencido"];

/** Los equipos prestados cuya devolución es anterior al día de `ahora` en Madrid, por fecha de devolución. */
export async function listarVencidos(almacen: Pick<Almacen, "listar">, ahora: Date): Promise<Vencido[]> {
  const hoy = hoyEnMadrid(ahora);
  const vencidos: Vencido[] = [];
  for (const { id, nombre, estado, persona, devolucion } of await listarEquipos(almacen)) {
    if (estado === "prestado" && persona !== undefined && devolucion !== undefined && devolucion < hoy) {
      vencidos.push({ id, nombre, persona, devolucion });
    }
  }
  return vencidos.sort((a, b) => a.devolucion.localeCompare(b.devolucion));
}
