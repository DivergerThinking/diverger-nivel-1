import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas, type Equipo } from "./index.js";

const IT = { email: "IT@empresa.com", nombre: "IT" };
const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };

async function crearApp(persona: { email: string; nombre: string }, almacen: Almacen): Promise<FastifyInstance> {
  const app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, done) => {
    request.persona = persona;
    done();
  });
  await app.register(rutas, { almacen });
  return app;
}

describe("POST /api/equipos (HU-ACC-02)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("da de alta el equipo a una cuenta de IT, en estado disponible", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const app = await crearApp(IT, almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Monitor 02" } });
    expect(respuesta.statusCode).toBe(201);
    const equipo = JSON.parse(respuesta.body) as Equipo;
    expect(equipo.id).not.toBe("");
    expect(equipo.nombre).toBe("Monitor 02");
    expect(equipo.estado).toBe("disponible");
    await app.close();
  });

  it("acepta la cuenta de servicio de la segunda posición de CORREOS_IT", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const app = await crearApp({ email: "inventario@empresa.com", nombre: "Inventario" }, almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Monitor 02" } });
    expect(respuesta.statusCode).toBe(201);
    await app.close();
  });

  it("responde 403 a una cuenta que no es de IT y no crea ningún equipo", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = almacenEnMemoria();
    const app = await crearApp(ANA, almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.listar("equipos_equipos")).toEqual([]);
    await app.close();
  });

  it("sin CORREOS_IT, ninguna cuenta es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const app = await crearApp(IT, almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Monitor 02" } });
    expect(respuesta.statusCode).toBe(403);
    await app.close();
  });

  it("pide el nombre a una cuenta de IT, también si es solo espacios", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const app = await crearApp(IT, almacenEnMemoria());
    for (const payload of [{}, { nombre: "" }, { nombre: "   " }]) {
      const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
    await app.close();
  });
});
