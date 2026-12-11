// Interfaz pública del contexto «Equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { crearEquipo, ErrorDeEquipos, esCuentaDeIt, SOLO_IT } from "./equipos.js";
import type { components } from "./api.gen.js";

export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

type NuevoEquipo = components["schemas"]["NuevoEquipo"];

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post<{ Body: NuevoEquipo | undefined }>("/api/equipos", async (request, reply) => {
    // Las cuentas de IT se leen de la configuración del despliegue en cada petición.
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const cuerpo: unknown = request.body;
    const nombre = cuerpo && typeof cuerpo === "object" ? (cuerpo as NuevoEquipo).nombre : undefined;
    try {
      return await reply.code(201).send(await crearEquipo(almacen, nombre));
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
