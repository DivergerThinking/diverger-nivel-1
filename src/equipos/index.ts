// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esIT, SOLO_IT } from "./acceso.js";
import { crearEquipo, ErrorDeEquipos } from "./equipos.js";
import type { components } from "./api.gen.js";

export { esIT, SOLO_IT } from "./acceso.js";
export { listarEquipos, obtenerEquipo, type Equipo, type EquipoCreado } from "./equipos.js";

type NuevoEquipo = components["schemas"]["NuevoEquipo"];

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post<{ Body: NuevoEquipo | null }>("/api/equipos", async (request, reply) => {
    // La lista de IT se lee de la configuración del despliegue en cada petición, no del código.
    if (!esIT(request.persona?.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
    try {
      const equipo = await crearEquipo(almacen, request.body?.nombre);
      return await reply.code(201).send(equipo);
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
