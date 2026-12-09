// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003). Prestamos lee los equipos
// con listarEquipos y obtenerEquipo.
export { rutas } from "./rutas.js";
export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";
