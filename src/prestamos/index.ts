// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import { equiposConEstado } from "./prestamos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. El servidor ya ha verificado el token de Google de cada
 * petición (401 «Inicia sesión con Google.» si falta, es de otro cliente OAuth o el correo no está verificado), y la
 * persona de cada operación es el correo de ese token.
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", () => equiposConEstado(almacen));
  return Promise.resolve();
};
