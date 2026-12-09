// Rutas del contexto «prestamos» (spec/contextos/prestamos/api.openapi.json). La API es la fijada por el cliente (ADR 0003):
// rutas, campos, códigos y mensajes tal cual. El servidor exige el inicio de sesión antes de llegar aquí (lib/auth.ts).
// Las rutas de IT llevan la guardia soloIT (HU-ACC-02): responden 403 a quien no es de IT antes de hacer nada.
import type { FastifyPluginAsync } from "fastify";
import type { OpcionesContexto } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { esFechaReal } from "./fechas.js";
import { soloIT } from "./it.js";
import { entregarEquipo, equiposConEstado, hoyEnMadrid, listarVencidos, solicitarEquipo } from "./prestamos.js";

type Solicitud = components["schemas"]["Solicitud"];

export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, opciones) => {
  app.get("/api/equipos", () => equiposConEstado(opciones.almacen));

  // Pedir un equipo disponible (HU-SOL-01): queda reservado a nombre de quien lo pide hasta que IT lo entrega. La fecha
  // se comprueba aquí: falta, no existe o ya ha pasado.
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    const { devolucion } = (request.body ?? {}) as Partial<Solicitud>;
    if (devolucion === undefined || devolucion === "") {
      return reply.code(400).send({ error: "Falta la fecha de devolución" });
    }
    if (typeof devolucion !== "string" || !esFechaReal(devolucion)) {
      return reply.code(400).send({ error: "La fecha de devolución no es válida" });
    }
    if (devolucion < hoyEnMadrid()) {
      return reply.code(400).send({ error: "La fecha de devolución ya ha pasado" });
    }
    const resultado = await solicitarEquipo(opciones.almacen, request.params.id, persona.email, devolucion);
    if (!resultado.ok) {
      return resultado.motivo === "no-existe"
        ? reply.code(404).send({ error: "No existe el equipo" })
        : reply.code(409).send({ error: "El equipo no está disponible" });
    }
    return reply.code(201).send(resultado.equipo);
  });

  app.get("/api/prestamos/vencidos", { preHandler: soloIT }, () => listarVencidos(opciones.almacen, hoyEnMadrid()));

  // Entregar un equipo reservado (HU-SOL-03): pasa a prestado con la misma persona y fecha. Solo IT (la guardia soloIT).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", { preHandler: soloIT }, async (request, reply) => {
    const resultado = await entregarEquipo(opciones.almacen, request.params.id);
    if (!resultado.ok) {
      return resultado.motivo === "no-existe"
        ? reply.code(404).send({ error: "No existe el equipo" })
        : reply.code(409).send({ error: "El equipo no está reservado" });
    }
    return resultado.equipo;
  });

  // Las operaciones de IT que quedan por construir (prestar, apuntar la devolución y el historial) ya comprueban que la
  // cuenta es de IT. Lo que hacen lo añaden sus historias; hasta entonces, responden 501.
  const pendiente = { error: "Esta operación todavía no está disponible." };
  app.post("/api/equipos/:id/prestamo", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));
  app.post("/api/equipos/:id/devolucion", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));
  app.get("/api/equipos/:id/historial", { preHandler: soloIT }, (_request, reply) => reply.code(501).send(pendiente));

  return Promise.resolve();
};
