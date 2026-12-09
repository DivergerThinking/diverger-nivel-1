// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { devolverEquipo, entregarEquipo, equiposConEstado, esCuentaDeIt, listarVencidos, obtenerHistorial, prestarEquipo, solicitarEquipo, SOLO_IT } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. El servidor ya ha verificado el token de Google de cada
 * petición (401 «Inicia sesión con Google.» si falta, es de otro cliente OAuth o el correo no está verificado), y la
 * persona de cada operación es el correo de ese token.
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => equiposConEstado(almacen));

  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona?.email ?? "";
    const resultado = await solicitarEquipo(almacen, request.params.id, persona, request.body, new Date());
    if (resultado.tipo === "error") return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(201).send(resultado.equipo);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const resultado = await entregarEquipo(almacen, request.params.id);
    if (resultado.tipo === "error") return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(200).send(resultado.equipo);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const resultado = await prestarEquipo(almacen, request.params.id, request.body, new Date());
    if (resultado.tipo === "error") return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(201).send(resultado.equipo);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const resultado = await devolverEquipo(almacen, request.params.id);
    if (resultado.tipo === "error") return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(200).send(resultado.equipo);
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    return reply.code(200).send(await listarVencidos(almacen, new Date()));
  });

  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    if (!esCuentaDeIt(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    const resultado = await obtenerHistorial(almacen, request.params.id);
    if (resultado.tipo === "error") return reply.code(resultado.status).send({ error: resultado.error });
    return reply.code(200).send(resultado.entradas);
  });
  return Promise.resolve();
};
