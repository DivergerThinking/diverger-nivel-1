// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquiposConEstado, SIN_SESION } from "./prestamos.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    // El servidor ya responde 401 sin un token válido; esto protege la ruta también si se registra sin él.
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.code(200).send(await listarEquiposConEstado(almacen));
  });
  return Promise.resolve();
};
