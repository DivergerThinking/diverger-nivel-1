// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003 del harness).
// «prestamos» la usa para comprobar que un equipo existe, leer su nombre y listar los equipos.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { Almacen, OpcionesContexto } from "../../lib/datos.js";
import { darDeAlta, ErrorDeEquipos, esCuentaDeIT, MENSAJES } from "./equipos.js";

export { esCuentaDeIT, listarEquipos, normalizarNombre, obtenerEquipo, type Equipo, type EquipoCreado } from "./equipos.js";

/** El código y el cuerpo de la respuesta al alta: el equipo creado o {"error": "<mensaje>"}. */
async function responderAlta(almacen: Almacen, email: string, cuerpo: unknown): Promise<{ status: number; cuerpo: object }> {
  try {
    if (!esCuentaDeIT(email)) throw new ErrorDeEquipos(403, MENSAJES.soloIT);
    return { status: 201, cuerpo: await darDeAlta(almacen, cuerpo) };
  } catch (error) {
    if (error instanceof ErrorDeEquipos) return { status: error.status, cuerpo: { error: error.message } };
    throw error;
  }
}

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    const { status, cuerpo } = await responderAlta(almacen, request.persona?.email ?? "", request.body);
    return reply.code(status).send(cuerpo);
  });
  return Promise.resolve();
};
