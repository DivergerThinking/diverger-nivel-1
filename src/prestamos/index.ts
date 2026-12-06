// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
// Ningún contexto la usa todavía. La sesión con Google la exige el servidor en todas las rutas de /api
// (401 «Inicia sesión con Google.»), así que aquí request.persona siempre es quien hace la petición.
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import {
  entregarEquipo,
  ErrorDePrestamos,
  listarEquipos,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  registrarDevolucion,
  solicitarEquipo,
} from "./prestamos.js";

export { listarEquipos, type Equipo, type EstadoEquipo } from "./prestamos.js";

/** El código y el cuerpo de la respuesta: el resultado de la operación o {"error": "<mensaje>"}. */
async function responder(status: number, operacion: () => Promise<object>): Promise<{ status: number; cuerpo: object }> {
  try {
    return { status, cuerpo: await operacion() };
  } catch (error) {
    if (error instanceof ErrorDePrestamos) return { status: error.status, cuerpo: { error: error.message } };
    throw error;
  }
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquipos(almacen));

  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const { status, cuerpo } = await responder(201, () =>
      solicitarEquipo(almacen, request.params.id, request.persona?.email ?? "", request.body),
    );
    return reply.code(status).send(cuerpo);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    const { status, cuerpo } = await responder(200, () => entregarEquipo(almacen, request.params.id, request.persona?.email ?? ""));
    return reply.code(status).send(cuerpo);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    const { status, cuerpo } = await responder(201, () =>
      prestarEquipo(almacen, request.params.id, request.persona?.email ?? "", request.body),
    );
    return reply.code(status).send(cuerpo);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    const { status, cuerpo } = await responder(200, () => registrarDevolucion(almacen, request.params.id, request.persona?.email ?? ""));
    return reply.code(status).send(cuerpo);
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const { status, cuerpo } = await responder(200, () => listarVencidos(almacen, request.persona?.email ?? ""));
    return reply.code(status).send(cuerpo);
  });

  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    const { status, cuerpo } = await responder(200, () => obtenerHistorial(almacen, request.params.id, request.persona?.email ?? ""));
    return reply.code(status).send(cuerpo);
  });

  return Promise.resolve();
};
