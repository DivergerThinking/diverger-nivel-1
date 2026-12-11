// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { hoyEnMadrid, listarEquipos, listarVencidos, SIN_SESION, sinPermisoDeIT } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. El servidor verifica el token de Google (cliente OAuth de
 * la aplicación y correo verificado) antes de llegar aquí; sin persona en la sesión, 401 (HU-ACC-01). Las operaciones
 * «Solo IT» leen las cuentas de IT de CORREOS_IT en cada petición: la lista se fija en el despliegue (HU-ACC-02).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.code(200).send(await listarEquipos(almacen));
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const sinPermiso = sinPermisoDeIT(request.persona, process.env.CORREOS_IT);
    if (sinPermiso) return reply.code(sinPermiso.status).send({ error: sinPermiso.error });
    return reply.code(200).send(await listarVencidos(almacen, hoyEnMadrid(new Date())));
  });
  return Promise.resolve();
};
