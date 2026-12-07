// Pantallas del contexto «Préstamos» (ADR 0053 del harness): las que describe spec/contextos/prestamos/pantallas.md.
// HU-ACC-01 añade la de los equipos; las demás llegan con sus historias.
import type { Pantalla } from "../pantallas.js";
import { EquiposLista } from "./EquiposLista.js";

export const pantallas: Pantalla[] = [{ id: "prestamos-equipos", titulo: "Equipos", Componente: EquiposLista }];
