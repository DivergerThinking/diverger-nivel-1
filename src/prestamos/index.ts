// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
// El inicio de sesión lo comprueba el servidor antes de llegar a estas rutas: sin un token de Google válido, con el
// correo verificado y emitido para el cliente OAuth de la aplicación, responde 401 «Inicia sesión con Google.» (HU-ACC-01).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esIT, SOLO_IT } from "../equipos/index.js";
import { registrarDevolucion } from "./devoluciones.js";
import { entregarEquipo } from "./entregas.js";
import { listarEquipos } from "./equipos.js";
import { listarHistorial } from "./historial.js";
import { prestarEquipo } from "./mostrador.js";
import { ErrorDePrestamos, solicitarEquipo } from "./solicitudes.js";
import { listarVencidos } from "./vencidos.js";
import type { components } from "./api.gen.js";

export { listarEquipos, type EquipoConEstado } from "./equipos.js";

type Solicitud = components["schemas"]["Solicitud"];
type PrestamoMostrador = components["schemas"]["PrestamoMostrador"];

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

  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    // La lista de IT se lee de la configuración del despliegue en cada petición (HU-ACC-02).
    if (!esIT(request.persona?.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
    try {
      return await reply.code(200).send(await entregarEquipo(almacen, request.params.id, new Date()));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  app.post<{ Params: { id: string }; Body: PrestamoMostrador | null }>("/api/equipos/:id/prestamo", async (request, reply) => {
    if (!esIT(request.persona?.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
    try {
      const { persona, devolucion } = request.body ?? {};
      return await reply.code(201).send(await prestarEquipo(almacen, request.params.id, persona, devolucion, new Date()));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    if (!esIT(request.persona?.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
    try {
      return await reply.code(200).send(await registrarDevolucion(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    if (!esIT(request.persona?.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
    return reply.code(200).send(await listarVencidos(almacen, new Date()));
  });

  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    if (!esIT(request.persona?.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
    try {
      return await reply.code(200).send(await listarHistorial(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
