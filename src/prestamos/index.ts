// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquiposConEstado, SIN_SESION } from "./prestamos.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. El servidor verifica el token de Google antes de
 * llegar aquí (app/server.ts y lib/auth.ts) y responde 401 sin él; la ruta no responde nada sin persona.
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.send(await listarEquiposConEstado(almacen));
  });
  return Promise.resolve();
};
