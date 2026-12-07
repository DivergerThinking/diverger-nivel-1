// Interfaz pública del contexto «Préstamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";

/**
 * Rutas del contrato spec/contextos/prestamos/api.openapi.json. HU-ACC-01 no añade ninguna: el inicio de sesión lo
 * comprueba el servidor antes de cada ruta /api. Cada historia añade la suya.
 */
export const rutas: FastifyPluginAsync<OpcionesContexto> = () => Promise.resolve();
