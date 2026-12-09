// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { ErrorDePrestamos, hoyEnMadrid, listarEquiposConEstado, solicitarEquipo } from "./prestamos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    return reply.send(await listarEquiposConEstado(almacen));
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    const cuerpo = request.body as { devolucion?: unknown } | null;
    try {
      const equipo = await solicitarEquipo(almacen, request.params.id, request.persona.email, cuerpo?.devolucion, hoyEnMadrid());
      return await reply.code(201).send(equipo);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
