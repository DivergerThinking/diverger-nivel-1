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
  devolverEquipo,
  entregarEquipo,
  hoyEnMadrid,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  solicitarEquipo,
} from "./prestamos.js";

const RUTA_SOLICITUD = "/api/equipos/:id/solicitud";
const RUTA_ENTREGA = "/api/equipos/:id/entrega";
const RUTA_PRESTAMO = "/api/equipos/:id/prestamo";
const RUTA_DEVOLUCION = "/api/equipos/:id/devolucion";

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

/** Una operación de IT sobre un equipo que no lee el cuerpo, como la entrega, la devolución o el historial. */
type OperacionSinCuerpo = (almacen: Almacen, equipoId: string) => Promise<{ status: number; cuerpo: unknown }>;

/** Sin sesión 401, sin ser de IT 403 y, si no, lo que responda la operación. No lee el cuerpo. */
async function responderSinCuerpo(
  operacion: OperacionSinCuerpo,
  almacen: Almacen,
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<FastifyReply> {
  if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
  // El permiso va antes que todo lo demás (ADR 0004).
  if (!esDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
  const resultado = await operacion(almacen, idDeLaRuta(request));
  return reply.code(resultado.status).send(resultado.cuerpo);
}

/** Las rutas que no leen el cuerpo, con la operación de cada una. */
const SIN_CUERPO = new Map<string | undefined, OperacionSinCuerpo>([
  [RUTA_ENTREGA, entregarEquipo],
  [RUTA_DEVOLUCION, devolverEquipo],
]);

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.setErrorHandler((error, request, reply) => {
    if (!esErrorDelCuerpo(error)) return reply.send(error);
    // La entrega y la devolución no leen el cuerpo: funcionan igual aunque no sea un objeto JSON.
    const sinCuerpo = SIN_CUERPO.get(request.routeOptions.url);
    if (sinCuerpo) return responderSinCuerpo(sinCuerpo, almacen, request, reply);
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

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
    return reply.code(200).send(await listarVencidos(almacen, hoyEnMadrid(new Date())));
  });

  app.get("/api/equipos/:id/historial", (request, reply) => responderSinCuerpo(obtenerHistorial, almacen, request, reply));

  app.post<{ Params: { id: string } }>(RUTA_SOLICITUD, async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    // La persona es siempre la de la sesión, nunca un dato de la petición.
    const resultado = await solicitarEquipo(almacen, request.params.id, request.persona.email, request.body, hoyEnMadrid(new Date()));
    return reply.code(resultado.status).send(resultado.cuerpo);
  });

  app.post(RUTA_ENTREGA, (request, reply) => responderSinCuerpo(entregarEquipo, almacen, request, reply));

  app.post(RUTA_DEVOLUCION, (request, reply) => responderSinCuerpo(devolverEquipo, almacen, request, reply));

  app.post<{ Params: { id: string } }>(RUTA_PRESTAMO, async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    // El permiso va antes que todo lo demás (ADR 0004).
    if (!esDeIT(request.persona.email)) return reply.code(403).send({ error: SOLO_IT });
    const resultado = await prestarEquipo(almacen, request.params.id, request.body);
    return reply.code(resultado.status).send(resultado.cuerpo);
  });
  return Promise.resolve();
};
