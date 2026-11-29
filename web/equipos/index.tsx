// Pantallas del contexto «equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { AltaDeEquipo } from "./AltaDeEquipo.js";

export const pantallas: Pantalla[] = [
  {
    id: "equipos-alta",
    titulo: "Alta de un equipo",
    Componente: AltaDeEquipo,
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
