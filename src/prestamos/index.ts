// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás contextos.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { FALTA_LA_FECHA, SIN_SESION, hoyEnMadrid, listarEquiposConEstado, solicitarEquipo } from "./prestamos.js";

const RUTA_SOLICITUD = "/api/equipos/:id/solicitud";

/** Si el error es de Fastify al leer el cuerpo: vacío, JSON mal formado o un tipo de contenido que no es JSON. */
function esErrorDelCuerpo(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  return typeof error.code === "string" && error.code.startsWith("FST_ERR_CTP_");
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  // En la solicitud, un cuerpo que no es un objeto JSON cuenta como una fecha de devolución que falta.
  app.setErrorHandler((error, request, reply) => {
    if (!esErrorDelCuerpo(error) || request.routeOptions.url !== RUTA_SOLICITUD) return reply.send(error);
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.code(400).send({ error: FALTA_LA_FECHA });
  });

  app.get("/api/equipos", async (request, reply) => {
    // El servidor ya responde 401 sin sesión; se repite aquí para que la ruta nunca enseñe equipos sin ella.
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.code(200).send(await listarEquiposConEstado(almacen));
  });

  app.post<{ Params: { id: string } }>(RUTA_SOLICITUD, async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    // La persona es siempre la de la sesión, nunca un dato de la petición.
    const resultado = await solicitarEquipo(almacen, request.params.id, request.persona.email, request.body, hoyEnMadrid(new Date()));
    return reply.code(resultado.status).send(resultado.cuerpo);
  });
  return Promise.resolve();
};
