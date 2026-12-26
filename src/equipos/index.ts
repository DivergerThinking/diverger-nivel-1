// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { crearEquipo, ErrorDeEquipos, esCuentaDeIt, SOLO_IT } from "./equipos.js";

export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

/**
 * Rutas del contrato spec/contextos/equipos/api.openapi.json. Las Cuentas de IT son las de la variable CORREOS_IT,
 * que se fija en el despliegue y se lee en cada petición.
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post<{ Body: unknown }>("/api/equipos", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email, process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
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
