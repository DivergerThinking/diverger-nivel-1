// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { crearEquipo, ErrorDeEquipos, esDeIt, SOLO_IT } from "./equipos.js";

export { esDeIt, listarEquipos, obtenerEquipo, type DatosEquipo, type Equipo } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    const cuerpo: unknown = request.body;
    const nombre = cuerpo && typeof cuerpo === "object" ? (cuerpo as { nombre?: unknown }).nombre : undefined;
    try {
      return await reply.code(201).send(await crearEquipo(almacen, nombre));
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
