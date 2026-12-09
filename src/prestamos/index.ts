// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esDeIT } from "./acceso.js";
import { devolverEquipo, entregarEquipo, ErrorDePrestamos, hoyEnMadrid, listarEquiposConEstado, listarHistorial, listarVencidos, prestarEquipo, solicitarEquipo } from "./prestamos.js";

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
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(request.persona.email, process.env["CORREOS_IT"])) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    try {
      return await reply.code(200).send(await entregarEquipo(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(request.persona.email, process.env["CORREOS_IT"])) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    try {
      return await reply.code(200).send(await devolverEquipo(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(request.persona.email, process.env["CORREOS_IT"])) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    const cuerpo = request.body as { persona?: unknown; devolucion?: unknown } | null;
    try {
      const equipo = await prestarEquipo(almacen, request.params.id, cuerpo?.persona, cuerpo?.devolucion);
      return await reply.code(201).send(equipo);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.get("/api/prestamos/vencidos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(request.persona.email, process.env["CORREOS_IT"])) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    return reply.send(await listarVencidos(almacen, hoyEnMadrid()));
  });
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(request.persona.email, process.env["CORREOS_IT"])) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    try {
      return await reply.send(await listarHistorial(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
