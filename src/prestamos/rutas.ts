// Rutas del contexto «prestamos» (spec/contextos/prestamos/api.openapi.json). La API es la fijada por el cliente (ADR 0003):
// rutas, campos, códigos y mensajes tal cual. El servidor exige el inicio de sesión antes de llegar aquí (lib/auth.ts).
import type { FastifyPluginAsync } from "fastify";
import type { OpcionesContexto } from "../../lib/datos.js";
import { equiposConEstado } from "./prestamos.js";

export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, opciones) => {
  app.get("/api/equipos", () => equiposConEstado(opciones.almacen));
  return Promise.resolve();
};
