// Pantallas del contexto «equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { AltaEquipos } from "./AltaEquipos.js";

export const pantallas: Pantalla[] = [
  {
    id: "equipos-alta",
    titulo: "Alta de equipos",
    Componente: AltaEquipos,
    // Solo IT: lo dice la lectura de los vencidos, que responde 403 a las demás cuentas.
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
