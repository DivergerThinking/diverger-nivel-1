// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás contextos.
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { FALTA_EL_NOMBRE, SOLO_IT, crearEquipo, esDeIT } from "./equipos.js";

export { esDeIT, listarEquipos, obtenerEquipo, type Device, type EquipoNuevo } from "./equipos.js";

/** Si el error es de Fastify al leer el cuerpo: vacío, JSON mal formado o un tipo de contenido que no es JSON. */
function esErrorDelCuerpo(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  return typeof error.code === "string" && error.code.startsWith("FST_ERR_CTP_");
}

/** Responde 403 si la persona no es de IT; si lo es, devuelve undefined y la ruta sigue. */
function soloIT(request: FastifyRequest, reply: FastifyReply): FastifyReply | undefined {
  return esDeIT(request.persona?.email ?? "") ? undefined : reply.code(403).send({ error: SOLO_IT });
}

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  // Un cuerpo que no es un objeto JSON cuenta como un nombre que falta, siempre después de comprobar el permiso.
  app.setErrorHandler((error, request, reply) => {
    if (!esErrorDelCuerpo(error)) return reply.send(error);
    return soloIT(request, reply) ?? reply.code(400).send({ error: FALTA_EL_NOMBRE });
  });

  app.post("/api/equipos", async (request, reply) => {
    // El permiso va antes que los datos de la petición.
    const prohibido = soloIT(request, reply);
    if (prohibido) return prohibido;
    const resultado = await crearEquipo(almacen, request.body);
    return reply.code(resultado.status).send(resultado.cuerpo);
  });
  return Promise.resolve();
};
