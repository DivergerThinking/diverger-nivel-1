import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { tokenDeCabecera, type Persona, type VerificarToken } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { listarEquipos, PRESTAMOS_ACTIVOS, type PrestamoActivo } from "./prestamos.js";

const ANA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const IT = "it@empresa.com";

/**
 * Tokens de prueba: «<cliente>:<correo>». Como el verificador de Google, solo acepta los emitidos para el cliente OAuth
 * de la aplicación; los de otro cliente no son válidos.
 */
const CLIENTE = "cliente-de-la-app";
const verificarToken: VerificarToken = (token) => {
  const [cliente, email] = token.split(":");
  return Promise.resolve(cliente === CLIENTE && email ? { email, nombre: email } : null);
};
const token = (email: string, cliente = CLIENTE) => ({ authorization: `Bearer ${cliente}:${email}` });

/** La API de equipos y préstamos con el almacén dado y el mismo inicio de sesión que app/server.ts. */
async function servidor(almacen: Almacen): Promise<FastifyInstance> {
  const app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", async (request, reply) => {
    const valor = tokenDeCabecera(request.headers.authorization);
    const persona = valor ? await verificarToken(valor) : null;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    request.persona = persona;
  });
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });
  return app;
}

async function darDeAlta(app: FastifyInstance, nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: token(IT), payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.unstubAllEnvs();
});

describe("GET /api/equipos (HU-ACC-01)", () => {
  it("una empleada con un token válido recibe 200 con la lista de equipos", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin equipos recibe 200 con una lista vacía", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token emitido para otro cliente OAuth recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(ANA.email, "otro-cliente") });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("listarEquipos", () => {
  it("da el estado de cada equipo con la persona y la devolución de su préstamo activo", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    const activo: PrestamoActivo = { equipoId: portatil, persona: ANA.email, devolucion: "2099-11-20", estado: "prestado" };
    await almacen.guardar(PRESTAMOS_ACTIVOS, portatil, activo);
    expect(await listarEquipos(almacen)).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" },
      { id: proyector, nombre: "Proyector 02", estado: "disponible" },
    ]);
  });
});
