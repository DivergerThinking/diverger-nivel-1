// Pantallas del contexto «Equipos» (ADR 0053 del harness): las que describe spec/contextos/equipos/pantallas.md.
import { siPuedeLlamar, type Pantalla } from "../pantallas.js";
import { EquiposAlta } from "./EquiposAlta.js";

export const pantallas: Pantalla[] = [
  {
    id: "equipos-alta",
    titulo: "Alta de equipos",
    Componente: EquiposAlta,
    // Solo IT: la API de los préstamos vencidos responde 403 a quien no es de IT.
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
