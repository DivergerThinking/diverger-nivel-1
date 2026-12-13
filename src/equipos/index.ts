// Interfaz pública del contexto «equipos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { esCuentaDeIt, SOLO_IT } from "./cuentasIt.js";
import { crearEquipo, ErrorDeEquipos, type EquipoCreado } from "./equipos.js";

export { cuentasDeIt, esCuentaDeIt, SOLO_IT } from "./cuentasIt.js";
export { listarEquipos, obtenerEquipo, type Equipo } from "./equipos.js";

type NuevoEquipo = components["schemas"]["NuevoEquipo"];

/** Rutas del contrato spec/contextos/equipos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.post("/api/equipos", async (request, reply) => {
    // Primero el permiso: a quien no es de IT no se le dice nada del cuerpo y no se crea ningún equipo.
    if (!esCuentaDeIt(request.persona?.email)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const cuerpo: unknown = request.body;
    const nombre = cuerpo !== null && typeof cuerpo === "object" ? (cuerpo as Partial<Record<keyof NuevoEquipo, unknown>>).nombre : undefined;
    let equipo: EquipoCreado;
    try {
      equipo = await crearEquipo(almacen, nombre);
    } catch (error) {
      if (error instanceof ErrorDeEquipos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });
  return Promise.resolve();
};
