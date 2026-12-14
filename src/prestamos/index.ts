// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
// El inicio de sesión lo comprueba el servidor antes de llegar a estas rutas: sin un token de Google válido, con el
// correo verificado y emitido para el cliente OAuth de la aplicación, responde 401 «Inicia sesión con Google.» (HU-ACC-01).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquipos } from "./equipos.js";

export { listarEquipos, type EquipoConEstado } from "./equipos.js";

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquipos(almacen));
  return Promise.resolve();
};
