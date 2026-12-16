// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás contextos.
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { Almacen, OpcionesContexto } from "../../lib/datos.js";
import { esDeIT } from "../equipos/index.js";
import {
  FALTAN_PERSONA_O_FECHA,
  FALTA_LA_FECHA,
  SIN_SESION,
  SOLO_IT,
  entregarEquipo,
  hoyEnMadrid,
  listarEquiposConEstado,
  prestarEquipo,
  solicitarEquipo,
} from "./prestamos.js";

const RUTA_SOLICITUD = "/api/equipos/:id/solicitud";
const RUTA_ENTREGA = "/api/equipos/:id/entrega";
const RUTA_PRESTAMO = "/api/equipos/:id/prestamo";

/** Si el error es de Fastify al leer el cuerpo: vacío, JSON mal formado o un tipo de contenido que no es JSON. */
function esErrorDelCuerpo(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  return typeof error.code === "string" && error.code.startsWith("FST_ERR_CTP_");
}

/** El id del equipo de la ruta. */
function idDeLaRuta(request: FastifyRequest): string {
  const params = request.params as { id?: unknown } | undefined;
  return typeof params?.id === "string" ? params.id : "";
}

/** La entrega: sin sesión 401, sin ser de IT 403 y, si no, la de entregarEquipo. No lee el cuerpo. */
async function responderEntrega(almacen: Almacen, request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply> {
  if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
  // El permiso va antes que todo lo demás (ADR 0004).
  if (!esDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
  const resultado = await entregarEquipo(almacen, idDeLaRuta(request));
  return reply.code(resultado.status).send(resultado.cuerpo);
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.setErrorHandler((error, request, reply) => {
    if (!esErrorDelCuerpo(error)) return reply.send(error);
    // La entrega no lee el cuerpo: funciona igual aunque no sea un objeto JSON.
    if (request.routeOptions.url === RUTA_ENTREGA) return responderEntrega(almacen, request, reply);
    // En el préstamo en el mostrador, un cuerpo que no es un objeto JSON cuenta como datos que faltan, después del permiso.
    if (request.routeOptions.url === RUTA_PRESTAMO) {
      if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
      if (!esDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
      return reply.code(400).send({ error: FALTAN_PERSONA_O_FECHA });
    }
    // En la solicitud, un cuerpo que no es un objeto JSON cuenta como una fecha de devolución que falta.
    if (request.routeOptions.url !== RUTA_SOLICITUD) return reply.send(error);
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

  app.post(RUTA_ENTREGA, (request, reply) => responderEntrega(almacen, request, reply));

  app.post<{ Params: { id: string } }>(RUTA_PRESTAMO, async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    // El permiso va antes que todo lo demás (ADR 0004).
    if (!esDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
    const resultado = await prestarEquipo(almacen, request.params.id, request.body);
    return reply.code(resultado.status).send(resultado.cuerpo);
  });
  return Promise.resolve();
};
