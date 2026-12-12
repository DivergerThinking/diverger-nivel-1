// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003 del harness).
// prestamos importa listarEquipos, obtenerEquipo y Equipo (spec/contextos/prestamos/contexto.md).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIT, SOLO_IT } from "./cuentasIt.js";
import { crearEquipo, ErrorDeEquipos, type EquipoCreado } from "./equipos.js";

export { esCuentaDeIT, SOLO_IT } from "./cuentasIt.js";
export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    // Las cuentas de IT se leen en cada petición de la configuración del despliegue, no del código (HU-ACC-02).
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    let creado: EquipoCreado;
    try {
      creado = await crearEquipo(almacen, request.body);
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(creado);
  });
  return Promise.resolve();
};
