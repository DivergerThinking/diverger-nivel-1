// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import {
  anularReserva,
  devolverEquipo,
  entregarEquipo,
  ErrorDePrestamos,
  esCuentaDeIt,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  pedirEquipo,
  prestarEquipo,
  type Reloj,
  SIN_SESION,
  SOLO_IT,
} from "./prestamos.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

/**
 * Responde 401 sin persona o 403 «Solo IT puede hacer esto.» si no es una Cuenta de IT, y devuelve true si ya ha
 * respondido. Las Cuentas de IT son las de la variable CORREOS_IT, que se fija en el despliegue y se lee en cada petición.
 */
function rechazarSiNoEsIt(request: FastifyRequest, reply: FastifyReply): boolean {
  if (!request.persona) {
    void reply.code(401).send({ error: SIN_SESION });
    return true;
  }
  if (!esCuentaDeIt(request.persona.email, process.env.CORREOS_IT)) {
    void reply.code(403).send({ error: SOLO_IT });
    return true;
  }
  return false;
}

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json, con el reloj de las reglas de fecha. El servidor verifica
 * el token de Google antes de llegar aquí (app/server.ts y lib/auth.ts) y responde 401 sin él; la ruta no responde nada
 * sin persona.
 */
export function crearRutas(reloj: Reloj): FastifyPluginAsync<OpcionesContexto> {
  return (app, { almacen }) => {
    app.get("/api/equipos", async (request, reply) => {
      if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
      return reply.send(await listarEquiposConEstado(almacen));
    });

    app.post<{ Params: { id: string }; Body: unknown }>("/api/equipos/:id/solicitud", async (request, reply) => {
      if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
      const cuerpo = request.body;
      const devolucion = typeof cuerpo === "object" && cuerpo !== null ? (cuerpo as { devolucion?: unknown }).devolucion : undefined;
      try {
        const equipo = await pedirEquipo(almacen, request.params.id, request.persona.email, devolucion, reloj);
        return await reply.code(201).send(equipo);
      } catch (error) {
        if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    });

    app.post<{ Params: { id: string } }>("/api/equipos/:id/anulacion", async (request, reply) => {
      if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
      try {
        return await reply.send(await anularReserva(almacen, request.params.id, request.persona.email));
      } catch (error) {
        if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    });

    app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
      if (rechazarSiNoEsIt(request, reply)) return reply;
      try {
        return await reply.send(await entregarEquipo(almacen, request.params.id));
      } catch (error) {
        if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    });

    app.post<{ Params: { id: string }; Body: unknown }>("/api/equipos/:id/prestamo", async (request, reply) => {
      if (rechazarSiNoEsIt(request, reply)) return reply;
      const cuerpo = typeof request.body === "object" && request.body !== null ? (request.body as { persona?: unknown; devolucion?: unknown }) : {};
      try {
        const equipo = await prestarEquipo(almacen, request.params.id, cuerpo.persona, cuerpo.devolucion, reloj);
        return await reply.code(201).send(equipo);
      } catch (error) {
        if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    });

    app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
      if (rechazarSiNoEsIt(request, reply)) return reply;
      try {
        return await reply.send(await devolverEquipo(almacen, request.params.id));
      } catch (error) {
        if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    });

    app.get("/api/prestamos/vencidos", async (request, reply) => {
      if (rechazarSiNoEsIt(request, reply)) return reply;
      return reply.send(await listarVencidos(almacen, reloj));
    });

    app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
      if (rechazarSiNoEsIt(request, reply)) return reply;
      try {
        return await reply.send(await obtenerHistorial(almacen, request.params.id));
      } catch (error) {
        if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
        throw error;
      }
    });
    return Promise.resolve();
  };
}

export const rutas: FastifyPluginAsync<OpcionesContexto> = crearRutas(() => new Date());
