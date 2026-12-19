// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás contextos.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import {
  entregarEquipo, listarEquiposConEstado, listarVencidos, obtenerHistorial, prestarEquipo, registrarDevolucion, solicitarEquipo,
} from "./prestamos.js";

export { listarEquiposConEstado, type EquipoConEstado } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. Sin un token válido, la plantilla responde 401
 * «Inicia sesión con Google.» antes de llegar a ellas (HU-ACC-01).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const { status, cuerpo } = await solicitarEquipo(almacen, request.persona?.email, request.params.id, request.body);
    return reply.code(status).send(cuerpo);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    const { status, cuerpo } = await entregarEquipo(almacen, request.persona?.email, request.params.id);
    return reply.code(status).send(cuerpo);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    const { status, cuerpo } = await prestarEquipo(almacen, request.persona?.email, request.params.id, request.body);
    return reply.code(status).send(cuerpo);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    const { status, cuerpo } = await registrarDevolucion(almacen, request.persona?.email, request.params.id);
    return reply.code(status).send(cuerpo);
  });
  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const { status, cuerpo } = await listarVencidos(almacen, request.persona?.email);
    return reply.code(status).send(cuerpo);
  });
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    const { status, cuerpo } = await obtenerHistorial(almacen, request.persona?.email, request.params.id);
    return reply.code(status).send(cuerpo);
  });
  return Promise.resolve();
};
