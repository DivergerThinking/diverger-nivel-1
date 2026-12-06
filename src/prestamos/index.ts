// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
// Ningún contexto la usa todavía. La sesión con Google la exige el servidor en todas las rutas de /api
// (401 «Inicia sesión con Google.»), así que aquí request.persona siempre es quien hace la petición.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquipos } from "./prestamos.js";

export { listarEquipos, type Equipo, type EstadoEquipo } from "./prestamos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquipos(almacen));
  return Promise.resolve();
};
