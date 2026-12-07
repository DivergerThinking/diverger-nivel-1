// Interfaz pública del contexto «Equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { darDeAlta } from "./alta.js";
import type { components } from "./api.gen.js";
import { esDeIT } from "./it.js";

export { cuentasDeIT, esDeIT } from "./it.js";
export type { Equipo } from "./alta.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, opciones) => {
  // El cuerpo puede faltar del todo (una petición sin JSON): por eso el tipo admite undefined.
  app.post<{ Body: components["schemas"]["NuevoEquipo"] | undefined }>("/api/equipos", async (request, reply) => {
    // Primero la cuenta: una persona que no es de IT no llega a saber si el nombre era válido.
    if (!esDeIT(request.persona?.email ?? "")) {
      return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    }
    const cuerpo = request.body;
    const nombre = typeof cuerpo?.nombre === "string" ? cuerpo.nombre.trim() : "";
    if (nombre === "") {
      return reply.code(400).send({ error: "Falta el nombre del equipo" });
    }
    const equipo = await darDeAlta(opciones.almacen, nombre);
    if (!equipo) {
      return reply.code(409).send({ error: "Ya hay un equipo con ese nombre" });
    }
    return reply.code(201).send(equipo);
  });
  return Promise.resolve();
};
