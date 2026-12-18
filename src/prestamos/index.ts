// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003).
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import {
  entregarEquipo,
  ErrorDePrestamos,
  esCuentaDeIT,
  hoyEnMadrid,
  listarEquiposConEstado,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  registrarDevolucion,
  SIN_SESION,
  solicitarEquipo,
  SOLO_IT,
} from "./prestamos.js";

export { listarEquiposConEstado, type Equipo } from "./prestamos.js";

/**
 * Para las operaciones «Solo IT» (HU-ACC-02): 401 sin sesión y 403 si el correo no está en CORREOS_IT, que se lee de la
 * configuración del despliegue en cada petición. Devuelve la respuesta de error, o null si la petición puede seguir.
 */
function rechazoSiNoEsIT(request: FastifyRequest, reply: FastifyReply): FastifyReply | null {
  if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
  if (!esCuentaDeIT(request.persona.email, process.env.CORREOS_IT)) return reply.code(403).send({ error: SOLO_IT });
  return null;
}

/** Rutas del contrato spec/contextos/prestamos/api.openapi.json. */
export const rutas: FastifyPluginAsync<OpcionesContexto> = (app, { almacen }) => {
  app.get("/api/equipos", async (request, reply) => {
    // El servidor ya responde 401 sin un token válido; esto protege la ruta también si se registra sin él.
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    return reply.code(200).send(await listarEquiposConEstado(almacen));
  });

  // Cualquier persona con la sesión iniciada pide un equipo a su nombre: el correo del token (HU-PRE-01).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    if (!request.persona) return reply.code(401).send({ error: SIN_SESION });
    let equipo;
    try {
      equipo = await solicitarEquipo(almacen, request.params.id, request.persona.email, request.body, hoyEnMadrid());
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });

  // Solo IT entrega un equipo reservado, que pasa a prestado con la persona y la fecha de la solicitud (HU-PRE-02).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    const rechazo = rechazoSiNoEsIT(request, reply);
    if (rechazo) return rechazo;
    let equipo;
    try {
      equipo = await entregarEquipo(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(200).send(equipo);
  });

  // Solo IT presta en el mostrador un equipo disponible a la persona que indica, aunque la devolución ya haya pasado (HU-PRE-03).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    const rechazo = rechazoSiNoEsIT(request, reply);
    if (rechazo) return rechazo;
    let equipo;
    try {
      equipo = await prestarEquipo(almacen, request.params.id, request.body);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(201).send(equipo);
  });

  // Solo IT apunta la devolución de un equipo prestado, que vuelve a estar disponible (HU-PRE-04).
  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    const rechazo = rechazoSiNoEsIT(request, reply);
    if (rechazo) return rechazo;
    let equipo;
    try {
      equipo = await registrarDevolucion(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(200).send(equipo);
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const rechazo = rechazoSiNoEsIT(request, reply);
    if (rechazo) return rechazo;
    return reply.code(200).send(await listarVencidos(almacen, hoyEnMadrid()));
  });

  // Solo IT consulta el historial de un equipo, del préstamo más reciente al más antiguo (HU-CON-02).
  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    const rechazo = rechazoSiNoEsIT(request, reply);
    if (rechazo) return rechazo;
    let historial;
    try {
      historial = await obtenerHistorial(almacen, request.params.id);
    } catch (error) {
      if (error instanceof ErrorDePrestamos) return reply.code(error.status).send({ error: error.message });
      throw error;
    }
    return reply.code(200).send(historial);
  });
  return Promise.resolve();
};
