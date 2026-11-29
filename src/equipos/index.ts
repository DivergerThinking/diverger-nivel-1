// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { crearEquipo, esCuentaDeIt } from "./equipos.js";

export { esCuentaDeIt, listarEquipos, obtenerEquipo } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    if (!request.persona || !esCuentaDeIt(request.persona.email)) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    const cuerpo = request.body as { nombre?: unknown } | null | undefined;
    const resultado = await crearEquipo(almacen, cuerpo?.nombre);
    if (!resultado.ok) return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(201).send(resultado.equipo);
  });
  return Promise.resolve();
};
