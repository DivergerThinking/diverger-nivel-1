// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás contextos.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquiposConEstado } from "./prestamos.js";

export { listarEquiposConEstado, type EquipoConEstado } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. Sin un token válido, la plantilla responde 401
 * «Inicia sesión con Google.» antes de llegar a ellas (HU-ACC-01).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));
  return Promise.resolve();
};
