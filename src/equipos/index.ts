// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIT, SOLO_IT } from "./cuentas-it.js";
import { crearEquipo, ErrorDeEquipos } from "./equipos.js";

export { correosDeIT, esCuentaDeIT, SOLO_IT } from "./cuentas-it.js";
export type { EquipoCreado } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    if (!request.persona || !esCuentaDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
    const cuerpo = request.body;
    const nombre = typeof cuerpo === "object" && cuerpo !== null ? (cuerpo as { nombre?: unknown }).nombre : undefined;
    try {
      const equipo = await crearEquipo(almacen, nombre);
      return await reply.code(201).send(equipo);
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
