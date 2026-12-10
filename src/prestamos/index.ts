// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import type { components } from "./api.gen.js";
import { esDeIT } from "./it.js";
import {
  devolverEquipo,
  entregarEquipo,
  ErrorDePrestamos,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  solicitarEquipo,
} from "./prestamos.js";

type EquipoDelContrato = components["schemas"]["Equipo"];
type EntradaDelContrato = components["schemas"]["EntradaHistorial"];

/** Un campo de texto del cuerpo, como «devolucion» o «persona»; si falta o no es texto, vacío, y la regla responde 400. */
function campoDelCuerpo(cuerpo: unknown, campo: string): string {
  if (typeof cuerpo !== "object" || cuerpo === null) return "";
  const valor: unknown = Reflect.get(cuerpo, campo);
  return typeof valor === "string" ? valor : "";
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    return listarEquiposConEstado(almacen);
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    const devolucion = campoDelCuerpo(request.body, "devolucion");
    if (devolucion === "") return reply.code(400).send({ error: "Falta la fecha de devolución" });
    try {
      const reserva = await solicitarEquipo(almacen, request.params.id, persona.email, devolucion);
      const reservado: EquipoDelContrato = reserva;
      return await reply.code(201).send(reservado);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email)) return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    try {
      const prestamo = await prestarEquipo(
        almacen,
        request.params.id,
        campoDelCuerpo(request.body, "persona"),
        campoDelCuerpo(request.body, "devolucion"),
      );
      const prestado: EquipoDelContrato = prestamo;
      return await reply.code(201).send(prestado);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email)) return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    try {
      const entregado = await entregarEquipo(almacen, request.params.id);
      const prestado: EquipoDelContrato = entregado;
      return await reply.code(200).send(prestado);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email)) return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    try {
      const devuelto = await devolverEquipo(almacen, request.params.id);
      const disponible: EquipoDelContrato = devuelto;
      return await reply.code(200).send(disponible);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email)) return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    return listarVencidos(almacen);
  });
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    if (!esDeIT(persona.email)) return reply.code(403).send({ error: "Solo IT puede hacer esto." });
    try {
      const historial: EntradaDelContrato[] = await obtenerHistorial(almacen, request.params.id);
      return historial;
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
  });
  return Promise.resolve();
};
