// Pantallas del contexto «equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { AltaEquipo } from "./AltaEquipo.js";

export const pantallas: Pantalla[] = [
  {
    id: "equipos-alta",
    titulo: "Alta de equipos",
    Componente: AltaEquipo,
    // Solo IT: la ruta de los préstamos vencidos responde 403 a quien no es de IT (HU-ACC-02).
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
