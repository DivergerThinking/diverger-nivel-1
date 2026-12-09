import type { Sesion } from "../pantallas.js";
import { ListaEquipos } from "./ListaEquipos.js";

/**
 * La gestión de IT (HU-ACC-02): enseña los equipos con su estado y el formulario para entregar uno reservado (HU-SOL-03).
 * Las acciones de prestar y apuntar la devolución llegan con sus historias. Solo la ve IT (ver index.tsx).
 */
export function GestionIT({ sesion }: { sesion: Sesion }) {
  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de IT</h2>
      <ListaEquipos sesion={sesion} conEntregar />
    </section>
  );
}
