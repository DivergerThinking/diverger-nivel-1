// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { darDeAltaEquipo, esCuentaDeIt, SOLO_IT } from "./equipos.js";

export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. Las cuentas de IT se leen de CORREOS_IT. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const resultado = await darDeAltaEquipo(almacen, request.body);
    if (resultado.tipo === "error") return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(201).send(resultado.equipo);
  });
  return Promise.resolve();
};
