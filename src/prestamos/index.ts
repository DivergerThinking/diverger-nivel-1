// Interfaz pública del contexto «prestamos»: lo único que pueden importar los demás (ADR 0003 del harness).
import type { FastifyPluginAsync } from "fastify";
import "../../lib/auth.js";
import type { OpcionesContexto } from "../../lib/datos.js";
import {
  devolucionDe,
  devolverEquipo,
  entregarEquipo,
  ErrorDePrestamos,
  hoyEnMadrid,
  listarEquipos,
  listarVencidos,
  pedirEquipo,
  prestamoMostradorDe,
  prestarEquipo,
  SIN_SESION,
  sinPermisoDeIT,
  verHistorial,
} from "./prestamos.js";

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

  app.post<{ Params: { id: string } }>("/api/equipos/:id/solicitud", async (request, reply) => {
    const persona = request.persona;
    if (!persona) return reply.code(401).send({ error: SIN_SESION });
    const resultado = await Promise.resolve()
      .then(() => pedirEquipo(almacen, request.params.id, persona.email, devolucionDe(request.body, hoyEnMadrid(new Date()))))
      .catch((error: unknown) => {
        if (error instanceof ErrorDePrestamos) return error;
        throw error;
      });
    if (resultado instanceof ErrorDePrestamos) return reply.code(resultado.status).send({ error: resultado.message });
    return reply.code(201).send(resultado);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/entrega", async (request, reply) => {
    const sinPermiso = sinPermisoDeIT(request.persona, process.env.CORREOS_IT);
    if (sinPermiso) return reply.code(sinPermiso.status).send({ error: sinPermiso.error });
    const resultado = await entregarEquipo(almacen, request.params.id).catch((error: unknown) => {
      if (error instanceof ErrorDePrestamos) return error;
      throw error;
    });
    if (resultado instanceof ErrorDePrestamos) return reply.code(resultado.status).send({ error: resultado.message });
    return reply.code(200).send(resultado);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/prestamo", async (request, reply) => {
    const sinPermiso = sinPermisoDeIT(request.persona, process.env.CORREOS_IT);
    if (sinPermiso) return reply.code(sinPermiso.status).send({ error: sinPermiso.error });
    const resultado = await Promise.resolve()
      .then(() => {
        const { persona, devolucion } = prestamoMostradorDe(request.body);
        return prestarEquipo(almacen, request.params.id, persona, devolucion);
      })
      .catch((error: unknown) => {
        if (error instanceof ErrorDePrestamos) return error;
        throw error;
      });
    if (resultado instanceof ErrorDePrestamos) return reply.code(resultado.status).send({ error: resultado.message });
    return reply.code(201).send(resultado);
  });

  app.post<{ Params: { id: string } }>("/api/equipos/:id/devolucion", async (request, reply) => {
    const sinPermiso = sinPermisoDeIT(request.persona, process.env.CORREOS_IT);
    if (sinPermiso) return reply.code(sinPermiso.status).send({ error: sinPermiso.error });
    const resultado = await devolverEquipo(almacen, request.params.id).catch((error: unknown) => {
      if (error instanceof ErrorDePrestamos) return error;
      throw error;
    });
    if (resultado instanceof ErrorDePrestamos) return reply.code(resultado.status).send({ error: resultado.message });
    return reply.code(200).send(resultado);
  });

  app.get("/api/prestamos/vencidos", async (request, reply) => {
    const sinPermiso = sinPermisoDeIT(request.persona, process.env.CORREOS_IT);
    if (sinPermiso) return reply.code(sinPermiso.status).send({ error: sinPermiso.error });
    return reply.code(200).send(await listarVencidos(almacen, hoyEnMadrid(new Date())));
  });

  app.get<{ Params: { id: string } }>("/api/equipos/:id/historial", async (request, reply) => {
    const sinPermiso = sinPermisoDeIT(request.persona, process.env.CORREOS_IT);
    if (sinPermiso) return reply.code(sinPermiso.status).send({ error: sinPermiso.error });
    const resultado = await verHistorial(almacen, request.params.id).catch((error: unknown) => {
      if (error instanceof ErrorDePrestamos) return error;
      throw error;
    });
    if (resultado instanceof ErrorDePrestamos) return reply.code(resultado.status).send({ error: resultado.message });
    return reply.code(200).send(resultado);
  });
  return Promise.resolve();
};
