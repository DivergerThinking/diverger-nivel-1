// Pantallas del contexto «prestamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
import { type Pantalla, siPuedeLlamar } from "../pantallas.js";
import { ListaDeEquipos } from "./ListaDeEquipos.js";
import { MostradorDeIT } from "./MostradorDeIT.js";

export const pantallas: Pantalla[] = [
  {
    id: "prestamos-equipos",
    titulo: "Equipos",
    Componente: ListaDeEquipos,
  },
  {
    id: "prestamos-mostrador",
    titulo: "Mostrador de IT",
    Componente: MostradorDeIT,
    visible: siPuedeLlamar("/api/prestamos/vencidos"),
  },
];
