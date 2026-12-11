// Interfaz pública del contexto «Préstamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import {
  entregarEquipo,
  ErrorDePrestamos,
  esCuentaDeIt,
  hoyEnMadrid,
  listarEquiposConEstado,
  listarHistorial,
  listarVencidos,
  prestarEquipo,
  registrarDevolucion,
  SIN_SESION,
  solicitarEquipo,
  SOLO_IT,
} from "./prestamos.js";
import type { components } from "./api.gen.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

type Solicitud = components["schemas"]["Solicitud"];
type PrestamoMostrador = components["schemas"]["PrestamoMostrador"];

/** Un error de la API se responde con su código y el cuerpo {"error": "<mensaje>"} del anexo; el resto sigue su camino. */
function responderError(reply: FastifyReply, error: unknown): FastifyReply {
  if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
  throw error;
}

/** Las operaciones «Solo IT»: 403 a una cuenta que no está en CORREOS_IT, leída de la configuración en cada petición. */
async function soloIt(request: FastifyRequest, reply: FastifyReply): Promise<FastifyReply | undefined> {
  if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
    return reply.code(403).send({ error: SOLO_IT });
  }
  return undefined;
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  // Todas las rutas exigen la sesión de Google; la persona de cada operación es el correo del token.
  app.addHook("onRequest", async (request, reply) => {
    if (!request.persona?.email) return reply.code(401).send({ error: SIN_SESION });
  });

  app.get("/api/equipos", async (request) => {
    request.log.info({ operacion: "prestamos.listarEquipos", persona: request.persona?.email }, "Lista de equipos");
    return listarEquiposConEstado(almacen);
  });

  app.post<{ Params: { id: string }; Body: Solicitud | undefined }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona?.email ?? "";
    request.log.info({ operacion: "prestamos.crearSolicitud", persona, equipo: request.params.id }, "Solicitud de un equipo");
    const cuerpo: unknown = request.body;
    const devolucion: unknown = cuerpo && typeof cuerpo === "object" ? (cuerpo as Solicitud).devolucion : undefined;
    try {
      return await reply.code(201).send(await solicitarEquipo(almacen, request.params.id, persona, devolucion, hoyEnMadrid(new Date())));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", { preHandler: soloIt }, async (request, reply) => {
    request.log.info({ operacion: "prestamos.entregarEquipo", persona: request.persona?.email, equipo: request.params.id }, "Entrega de un equipo");
    try {
      return await reply.code(200).send(await entregarEquipo(almacen, request.params.id));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.post<{ Params: { id: string }; Body: PrestamoMostrador | undefined }>(
    "/api/equipos/:id/prestamo",
    { preHandler: soloIt },
    async (request, reply) => {
      request.log.info({ operacion: "prestamos.prestarEquipo", persona: request.persona?.email, equipo: request.params.id }, "Préstamo en el mostrador");
      const cuerpo: unknown = request.body;
      const { persona, devolucion }: Record<string, unknown> = cuerpo && typeof cuerpo === "object" ? (cuerpo as Record<string, unknown>) : {};
      try {
        return await reply.code(201).send(await prestarEquipo(almacen, request.params.id, persona, devolucion));
      } catch (error) {
        return responderError(reply, error);
      }
    },
  );

  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", { preHandler: soloIt }, async (request, reply) => {
    request.log.info({ operacion: "prestamos.registrarDevolucion", persona: request.persona?.email, equipo: request.params.id }, "Devolución de un equipo");
    try {
      return await reply.code(200).send(await registrarDevolucion(almacen, request.params.id));
    } catch (error) {
      return responderError(reply, error);
    }
  });

  app.get("/api/prestamos/vencidos", { preHandler: soloIt }, async (request) => {
    request.log.info({ operacion: "prestamos.listarVencidos", persona: request.persona?.email }, "Préstamos vencidos");
    return listarVencidos(almacen, hoyEnMadrid(new Date()));
  });

  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", { preHandler: soloIt }, async (request, reply) => {
    request.log.info({ operacion: "prestamos.listarHistorial", persona: request.persona?.email, equipo: request.params.id }, "Historial de un equipo");
    try {
      return await reply.code(200).send(await listarHistorial(almacen, request.params.id));
    } catch (error) {
      return responderError(reply, error);
    }
  });
  return Promise.resolve();
};
