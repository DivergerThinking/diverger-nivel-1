// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esDeIt } from "../equipos/index.js";
import {
  entregarEquipo,
  ErrorDePrestamos,
  hoyEnMadrid,
  listarEquipos,
  listarVencidos,
  pedirEquipo,
  prestarEquipo,
  registrarDevolucion,
  SIN_SESION,
  SOLO_IT,
  verHistorial,
} from "./prestamos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.send(await listarEquipos(almacen));
  });

  // Cualquiera con sesión (HU-PRE-01): la persona de la solicitud es el correo del token.
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    const cuerpo: unknown = request.body;
    const devolucion = cuerpo && typeof cuerpo === "object" ? (cuerpo as { devolucion?: unknown }).devolucion : undefined;
    try {
      return await reply.code(201).send(await pedirEquipo(almacen, request.params.id, persona.email, devolucion, hoyEnMadrid()));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  // Solo IT (HU-PRE-02): entrega un equipo reservado, que pasa a prestado.
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    try {
      return await reply.send(await entregarEquipo(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  // Solo IT (HU-PRE-03): presta en el mostrador un equipo disponible, también con una devolución anterior a hoy.
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    const cuerpo: unknown = request.body;
    const { persona: quien, devolucion } = (cuerpo && typeof cuerpo === "object" ? cuerpo : {}) as { persona?: unknown; devolucion?: unknown };
    try {
      return await reply.code(201).send(await prestarEquipo(almacen, request.params.id, quien, devolucion));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  // Solo IT (HU-PRE-04): apunta la devolución de un equipo prestado, que vuelve a estar disponible.
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    try {
      return await reply.send(await registrarDevolucion(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });

  // Solo IT (HU-ACC-02): las cuentas de CORREOS_IT.
  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    return reply.send(await listarVencidos(almacen, hoyEnMadrid()));
  });

  // Solo IT (HU-SEG-02): los préstamos de un equipo, del más reciente al más antiguo.
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    if (!esDeIt(persona.email)) return reply.code(403).send({ error: SOLO_IT });
    try {
      return await reply.send(await verHistorial(almacen, request.params.id));
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
