// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIt } from "../equipos/index.js";
import {
  devolverEquipo,
  entregarEquipo,
  listarEquiposConEstado,
  listarHistorial,
  listarVencidos,
  MENSAJE_SOLO_IT,
  prestarEquipo,
  type ResultadoEquipo,
  solicitarEquipo,
} from "./prestamos.js";

/** Deja pasar solo a las cuentas de CORREOS_IT; a las demás les responde 403. */
async function soloIt(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (!request.persona || !esCuentaDeIt(request.persona.email)) {
    await reply.code(403).send({ error: MENSAJE_SOLO_IT });
  }
}

function responder(reply: FastifyReply, resultado: ResultadoEquipo) {
  return resultado.ok ? reply.send(resultado.equipo) : reply.code(resultado.status).send({ error: resultado.error });
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  const opciones = { preHandler: soloIt };
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));
  app.post<{ Params: { id: string }; Body: { devolucion?: unknown } | null }>("/api/equipos/:id/solicitud", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    const resultado = await solicitarEquipo(almacen, request.params.id, request.persona.email, request.body?.devolucion);
    if (!resultado.ok) return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(201).send(resultado.equipo);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", opciones, async (request, reply) =>
    responder(reply, await entregarEquipo(almacen, request.params.id)),
  );
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", opciones, async (request, reply) =>
    responder(reply, await devolverEquipo(almacen, request.params.id)),
  );
  app.get("/api/prestamos/vencidos", opciones, () => listarVencidos(almacen));
  // Solo IT, pero su lógica es de otras historias: hasta entonces la cuenta de un empleado ya recibe 403.
  app.post<{ Params: { id: string }; Body: { persona?: unknown; devolucion?: unknown } | null }>(
    "/api/equipos/:id/prestamo",
    opciones,
    async (request, reply) => {
      const resultado = await prestarEquipo(almacen, request.params.id, request.body?.persona, request.body?.devolucion);
      if (!resultado.ok) return reply.code(resultado.status).send({ error: resultado.error });
      return reply.code(201).send(resultado.equipo);
    },
  );
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", opciones, async (request, reply) => {
    const resultado = await listarHistorial(almacen, request.params.id);
    return resultado.ok ? resultado.historial : reply.code(resultado.status).send({ error: resultado.error });
  });
  return Promise.resolve();
};
