// Rutas del contexto «prestamos» (spec/contextos/prestamos/api.openapi.json). La API es la fijada por el cliente (ADR 0003):
// rutas, campos, códigos y mensajes tal cual. El servidor exige el inicio de sesión antes de llegar aquí (lib/auth.ts).
// Las rutas de IT llevan la guardia soloIT (HU-ACC-02): responden 403 a quien no es de IT antes de hacer nada.
import type { FastifyPluginAsync } from "fastify";
import type { OpcionesContexto } from "../../lib/datos.js";
import { soloIT } from "./it.js";
import { equiposConEstado, hoyEnMadrid, listarVencidos } from "./prestamos.js";

export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, opciones) => {
  app.get("/api/equipos", () => equiposConEstado(opciones.almacen));

  app.get("/api/prestamos/vencidos", { preHandler: soloIT }, () => listarVencidos(opciones.almacen, hoyEnMadrid()));

  // Las operaciones de IT que quedan por construir (entregar, prestar, apuntar la devolución y el historial) ya
  // comprueban que la cuenta es de IT. Lo que hacen lo añaden sus historias; hasta entonces, responden 501.
  const pendiente = { error: "Esta operación todavía no está disponible." };
  app.post("/api/equipos/:id/entrega", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));
  app.post("/api/equipos/:id/prestamo", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));
  app.post("/api/equipos/:id/devolucion", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));
  app.get("/api/equipos/:id/historial", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));

  return Promise.resolve();
};
