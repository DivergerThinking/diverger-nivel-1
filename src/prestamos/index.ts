// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { esCuentaDeIT, SOLO_IT } from "./cuentasIt.js";
import { fechaEnMadrid, listarEquiposConEstado, listarVencidos } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. Todas exigen sesión: el servidor responde 401
 * «Inicia sesión con Google.» sin un token de Google válido, con el correo verificado y del cliente OAuth (HU-ACC-01).
 * Las operaciones de IT responden 403 «Solo IT puede hacer esto.» a quien no está en CORREOS_IT (HU-ACC-02).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    // Las cuentas de IT se leen en cada petición de la configuración del despliegue, no del código.
    if (!esCuentaDeIT(request.persona?.email ?? "", process.env.CORREOS_IT)) {
      return reply.code(403).send({ error: SOLO_IT });
    }
    return listarVencidos(almacen, fechaEnMadrid(new Date()));
  });
  return Promise.resolve();
};
