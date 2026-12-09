// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { darDeAlta, ErrorDeEquipos } from "./equipos.js";
import { esDeIT } from "./it.js";

export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

type EquipoCreado = components["schemas"]["EquipoCreado"];

/** El nombre que llega en el cuerpo; si falta o no es texto, vacío, y la regla responde 400. */
function nombreDelCuerpo(cuerpo: unknown): string {
  if (typeof cuerpo !== "object" || cuerpo === null || !("nombre" in cuerpo)) return "";
  return typeof cuerpo.nombre === "string" ? cuerpo.nombre : "";
}

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email)) return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    try {
      const equipo = await darDeAlta(almacen, nombreDelCuerpo(request.body));
      const creado: EquipoCreado = { id: equipo.id, nombre: equipo.nombre, estado: "disponible" };
      return await reply.code(201).send(creado);
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
