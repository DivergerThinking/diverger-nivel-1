// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIT, SOLO_IT } from "./cuentasIt.js";
import {
  entregarEquipo,
  ErrorDePrestamos,
  fechaEnMadrid,
  listarEquiposConEstado,
  listarVencidos,
  prestarEquipo,
  registrarDevolucion,
  solicitarEquipo,
  verHistorial,
  type EquipoConEstado,
} from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. Todas exigen sesión: el servidor responde 401
 * «Inicia sesión con Google.» sin un token de Google válido, con el correo verificado y del cliente OAuth (HU-ACC-01).
 * Las operaciones de IT responden 403 «Solo IT puede hacer esto.» a quien no está en CORREOS_IT (HU-ACC-02).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));

  // Cualquier persona con sesión pide un equipo disponible, que queda reservado a su nombre (HU-PRE-01).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    let equipo: EquipoConEstado;
    try {
      equipo = await solicitarEquipo(almacen, request.params.id, request.persona?.email ?? "", request.body, fechaEnMadrid(new Date()));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });

  // IT entrega un equipo reservado, que pasa a prestado con la persona y la devolución de la solicitud (HU-PRE-02).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    try {
      return await entregarEquipo(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  // IT presta en el mostrador un equipo disponible a quien viene a pedirlo, aunque la devolución ya haya pasado (HU-PRE-03).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    let equipo: EquipoConEstado;
    try {
      equipo = await prestarEquipo(almacen, request.params.id, request.body);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });

  // IT apunta la devolución de un equipo prestado, que vuelve a estar disponible sin persona ni devolución (HU-PRE-04).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    try {
      return await registrarDevolucion(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    // Las cuentas de IT se leen en cada petición de la configuración del despliegue, no del código.
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    return listarVencidos(almacen, fechaEnMadrid(new Date()));
  });

  // IT consulta los préstamos de un equipo, del más reciente al más antiguo (HU-SEG-02).
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    try {
      return await verHistorial(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
