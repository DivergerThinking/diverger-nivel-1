// Interfaz pública del contexto «Préstamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIt, hoyEnMadrid, listarEquiposConEstado, listarVencidos, SIN_SESION, SOLO_IT } from "./prestamos.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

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

  app.get("/api/prestamos/vencidos", { preHandler: soloIt }, async (request) => {
    request.log.info({ operacion: "prestamos.listarVencidos", persona: request.persona?.email }, "Préstamos vencidos");
    return listarVencidos(almacen, hoyEnMadrid(new Date()));
  });
  return Promise.resolve();
};
