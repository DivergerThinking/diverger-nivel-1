// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
// El inicio de sesión lo comprueba el servidor antes de llegar a estas rutas: sin un token de Google válido, con el
// correo verificado y emitido para el cliente OAuth de la aplicación, responde 401 «Inicia sesión con Google.» (HU-ACC-01).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquipos } from "./equipos.js";
import { ErrorDePrestamos, solicitarEquipo } from "./solicitudes.js";
import type { components } from "./api.gen.js";

export { listarEquipos, type EquipoConEstado } from "./equipos.js";

type Solicitud = components["schemas"]["Solicitud"];

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquipos(almacen));

  app.post<{ Params: { id: string }; Body: Solicitud | null }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona?.email;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    try {
      const equipo = await solicitarEquipo(almacen, request.params.id, persona, request.body?.devolucion, new Date());
      return await reply.code(201).send(equipo);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
