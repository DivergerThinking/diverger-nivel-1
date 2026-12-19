// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás contextos, como prestamos.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { crearEquipo } from "./equipos.js";

export { esCuentaDeIT, SOLO_IT } from "./cuentas.js";
export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    const { status, cuerpo } = await crearEquipo(almacen, request.persona?.email, request.body);
    return reply.code(status).send(cuerpo);
  });
  return Promise.resolve();
};
