// Interfaz pública del contexto «Préstamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquiposConEstado, SIN_SESION } from "./prestamos.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  // Todas las rutas exigen la sesión de Google; la persona de cada operación es el correo del token.
  app.addHook("onRequest", async (request, reply) => {
    if (!request.persona?.email) return reply.code(401).send({ error: SIN_SESION });
  });

  app.get("/api/equipos", async (request) => {
    request.log.info({ operacion: "prestamos.listarEquipos", persona: request.persona?.email }, "Lista de equipos");
    return listarEquiposConEstado(almacen);
  });
  return Promise.resolve();
};
