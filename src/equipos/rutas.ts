// Rutas del contexto «equipos» (spec/contextos/equipos/api.openapi.json). La API es la fijada por el cliente (ADR 0003):
// rutas, campos, códigos y mensajes tal cual.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { crearEquipo } from "./equipos.js";
import { esCuentaDeIT } from "./it.js";

type AltaEquipo = components["schemas"]["AltaEquipo"];

export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, opciones) => {
  app.post("/api/equipos", async (request, reply) => {
    const persona = request.persona;
    if (!persona || !esCuentaDeIT(persona.email)) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    const { nombre } = (request.body ?? {}) as Partial<AltaEquipo>;
    if (typeof nombre !== "string" || nombre.trim() === "") {
      return reply.code(400).send({ error: "Falta el nombre del equipo" });
    }
    const alta = await crearEquipo(opciones.almacen, nombre);
    if (!alta.ok) return reply.code(409).send({ error: "Ya hay un equipo con ese nombre" });
    return reply.code(201).send({ id: alta.equipo.id, nombre: alta.equipo.nombre, estado: "disponible" });
  });
  return Promise.resolve();
};
