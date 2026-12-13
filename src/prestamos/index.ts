// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { ErrorDePrestamos, hoyEnMadrid, listarEquiposConEstado, solicitarEquipo, type EquipoConEstado } from "./prestamos.js";

const SIN_SESION = "Inicia sesión con Google.";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. Todas exigen un token de Google válido, con el correo
 * verificado y emitido para el cliente OAuth de la aplicación (401 «Inicia sesión con Google.»). El servidor lo verifica,
 * pero decide qué rutas lo piden por la URL tal como llega, sin decodificar, y el enrutador sí la decodifica: con
 * «/%61pi/equipos» se llegaría a estas rutas sin sesión. Por eso cada ruta del contexto vuelve a exigir la persona.
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  // El plugin no está envuelto en fastify-plugin, así que el hook solo se aplica a las rutas de este contexto.
  app.addHook("preHandler", (request, reply, done) => {
    if (request.persona) {
      done();
      return;
    }
    void reply.code(401).send({ error: SIN_SESION });
  });
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona?.email;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    let equipo: EquipoConEstado;
    try {
      equipo = await solicitarEquipo(almacen, request.params.id, persona, request.body, hoyEnMadrid());
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });
  return Promise.resolve();
};
