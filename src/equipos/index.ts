// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esDeIT } from "./acceso.js";
import { crearEquipo, ErrorDeEquipos } from "./equipos.js";

export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    if (!request.persona || !esDeIT(request.persona.email, process.env["CORREOS_IT"])) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    const cuerpo = request.body as { nombre?: unknown } | null;
    try {
      const equipo = await crearEquipo(almacen, cuerpo?.nombre);
      return await reply.code(201).send({ id: equipo.id, nombre: equipo.nombre, estado: "disponible" });
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
