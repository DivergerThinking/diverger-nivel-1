// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import type { OpcionesContexto } from "../../lib/datos.js";
import { listarEquiposConEstado } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. Todas exigen sesión: el servidor responde 401
 * «Inicia sesión con Google.» sin un token de Google válido, con el correo verificado y del cliente OAuth (HU-ACC-01).
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => listarEquiposConEstado(almacen));
  return Promise.resolve();
};
