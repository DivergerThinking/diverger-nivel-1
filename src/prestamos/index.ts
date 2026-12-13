// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIt, SOLO_IT } from "../equipos/index.js";
import {
  devolverEquipo,
  entregarEquipo,
  ErrorDePrestamos,
  hoyEnMadrid,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  solicitarEquipo,
  type EntradaHistorial,
  type EquipoConEstado,
} from "./prestamos.js";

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
  // Solo IT: primero el permiso, así a quien no es de IT no se le dice si el equipo existe.
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email)) return reply.code(403).send({ error: SOLO_IT });
    let equipo: EquipoConEstado;
    try {
      equipo = await entregarEquipo(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(200).send(equipo);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email)) return reply.code(403).send({ error: SOLO_IT });
    let equipo: EquipoConEstado;
    try {
      equipo = await prestarEquipo(almacen, request.params.id, request.body);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email)) return reply.code(403).send({ error: SOLO_IT });
    let equipo: EquipoConEstado;
    try {
      equipo = await devolverEquipo(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(200).send(equipo);
  });
  app.get("/api/prestamos/vencidos", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email)) return reply.code(403).send({ error: SOLO_IT });
    return reply.code(200).send(await listarVencidos(almacen, hoyEnMadrid()));
  });
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email)) return reply.code(403).send({ error: SOLO_IT });
    let entradas: EntradaHistorial[];
    try {
      entradas = await obtenerHistorial(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(200).send(entradas);
  });
  return Promise.resolve();
};
