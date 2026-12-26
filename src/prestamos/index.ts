// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIt, listarEquiposConEstado, listarVencidos, type Reloj, SIN_SESION, SOLO_IT } from "./prestamos.js";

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

    app.get("/api/prestamos/vencidos", async (request, reply) => {
      if (rechazarSiNoEsIt(request, reply)) return reply;
      return reply.send(await listarVencidos(almacen, reloj));
    });
    return Promise.resolve();
  };
}

export const rutas: FastifyPluginAsync<OpcionesContexto> = crearRutas(() => new Date());
