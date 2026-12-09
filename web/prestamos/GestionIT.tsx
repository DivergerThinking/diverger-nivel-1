import type { Sesion } from "../pantallas.js";
import { ListaEquipos } from "./ListaEquipos.js";

/**
 * La gestión de IT (HU-ACC-02): enseña los equipos con su estado, el formulario para prestar uno disponible en el mostrador
 * (HU-MOS-01) y el de entregar uno reservado (HU-SOL-03). La acción de apuntar la devolución llega con su historia. Solo la
 * ve IT (ver index.tsx).
 */
export function GestionIT({ sesion }: { sesion: Sesion }) {
  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de IT</h2>
      <ListaEquipos sesion={sesion} conPrestar conEntregar />
    </section>
  );
}
