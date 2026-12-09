import type { Sesion } from "../pantallas.js";
import { ListaEquipos } from "./ListaEquipos.js";

/**
 * La gestión de IT (HU-ACC-02): por ahora enseña los equipos con su estado, igual que la pantalla de equipos. Las acciones
 * de entregar, prestar y apuntar la devolución llegan con sus historias. Solo la ve IT (ver index.tsx).
 */
export function GestionIT({ sesion }: { sesion: Sesion }) {
  return (
    <section aria-labelledby="prestamos-gestion">
      <h2 id="prestamos-gestion">Gestión de IT</h2>
      <ListaEquipos sesion={sesion} />
    </section>
  );
}
