// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { correosDeIT, crearEquipo, ErrorDeEquipos, esDeIT, SOLO_IT } from "./equipos.js";

export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

/**
 * Rutas del contrato spec/contextos/equipos/api.openapi.json. Las cuentas de IT se leen de CORREOS_IT en cada petición:
 * la lista se fija en el despliegue, no en el código (HU-ACC-02).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email, correosDeIT(process.env.CORREOS_IT))) return reply.code(403).send({ error: SOLO_IT });
    const cuerpo: unknown = request.body;
    const nombre = cuerpo && typeof cuerpo === "object" ? (cuerpo as { nombre?: unknown }).nombre : undefined;
    const resultado = await crearEquipo(almacen, nombre).catch((error: unknown) => {
      if (error instanceof ErrorDeEquipos) return error;
      throw error;
    });
    if (resultado instanceof ErrorDeEquipos) return reply.code(resultado.status).send({ error: resultado.message });
    return reply.code(201).send(resultado);
  });
  return Promise.resolve();
};
