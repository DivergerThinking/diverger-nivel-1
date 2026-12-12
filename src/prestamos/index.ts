// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esDeIt } from "../equipos/index.js";
import { hoyEnMadrid, listarEquipos, listarVencidos, SIN_SESION, SOLO_IT } from "./prestamos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.send(await listarEquipos(almacen));
  });

  // Solo IT (HU-ACC-02): las cuentas de CORREOS_IT.
  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    return reply.send(await listarVencidos(almacen, hoyEnMadrid()));
  });
  return Promise.resolve();
};
