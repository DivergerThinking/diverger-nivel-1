import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { esDeIt, listarEquipos, obtenerEquipo, rutas } from "./index.js";
import { crearEquipo } from "./equipos.js";

const INVENTARIO = { email: "inventario@empresa.com", nombre: "Inventario" };
const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };

/** La API del contexto con el almacén dado; la persona sale de la cabecera x-persona, como si el token fuera suyo. */
async function servidor(almacen: Almacen): Promise<FastifyInstance> {
  const app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", async (request) => {
    const email = request.headers["x-persona"];
    request.persona = typeof email === "string" ? ({ email, nombre: email } satisfies Persona) : null;
    await Promise.resolve();
  });
  await app.register(rutas, { almacen });
  return app;
}

const alta = (app: FastifyInstance, persona: Persona, cuerpo: unknown) =>
  app.inject({ method: "POST", url: "/api/equipos", headers: { "x-persona": persona.email }, payload: cuerpo as object });

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.unstubAllEnvs();
});

describe("esDeIt", () => {
  it("reconoce las cuentas de CORREOS_IT sin importar mayúsculas ni espacios", () => {
    expect(esDeIt("inventario@empresa.com", "it@empresa.com, Inventario@empresa.com")).toBe(true);
    expect(esDeIt("IT@Empresa.com", "it@empresa.com")).toBe(true);
  });

  it("no reconoce otras cuentas ni a nadie con la lista vacía", () => {
    expect(esDeIt("ana.perez@empresa.com", "it@empresa.com")).toBe(false);
    expect(esDeIt("ana.perez@empresa.com", "")).toBe(false);
    expect(esDeIt("", "it@empresa.com,")).toBe(false);
  });

  it("lee la lista de la variable CORREOS_IT del despliegue", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    expect(esDeIt("it@empresa.com")).toBe(true);
    expect(esDeIt("ana.perez@empresa.com")).toBe(false);
  });
});

describe("POST /api/equipos (HU-ACC-02)", () => {
  it("una cuenta de CORREOS_IT da de alta el equipo, aunque cambien las mayúsculas: 201 disponible", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,Inventario@empresa.com");
    app = await servidor(almacenEnMemoria());
    const respuesta = await alta(app, INVENTARIO, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
  });

  it("una cuenta que no es de IT recibe 403 y no da de alta nada", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const respuesta = await alta(app, ANA, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    app = await servidor(almacenEnMemoria());
    const respuesta = await alta(app, INVENTARIO, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin persona responde 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("IT con el nombre vacío recibe 400", async () => {
    vi.stubEnv("CORREOS_IT", "inventario@empresa.com");
    app = await servidor(almacenEnMemoria());
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}]) {
      const respuesta = await alta(app, INVENTARIO, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("IT con un nombre repetido, con otras mayúsculas o espacios, recibe 409", async () => {
    vi.stubEnv("CORREOS_IT", "inventario@empresa.com");
    app = await servidor(almacenEnMemoria());
    expect((await alta(app, INVENTARIO, { nombre: "Portátil 07" })).statusCode).toBe(201);
    const respuesta = await alta(app, INVENTARIO, { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });
});

describe("crearEquipo, listarEquipos y obtenerEquipo", () => {
  it("dos altas a la vez con el mismo nombre: solo sale bien una", async () => {
    const almacen = almacenEnMemoria();
    const resultados = await Promise.allSettled([crearEquipo(almacen, "Monitor 03"), crearEquipo(almacen, "monitor 03")]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("lista los equipos por nombre y obtiene uno por su id", async () => {
    const almacen = almacenEnMemoria();
    const proyector = await crearEquipo(almacen, "Proyector 02");
    const portatil = await crearEquipo(almacen, "Portátil 07");
    expect(await listarEquipos(almacen)).toEqual([
      { id: portatil.id, nombre: "Portátil 07" },
      { id: proyector.id, nombre: "Proyector 02" },
    ]);
    expect(await obtenerEquipo(almacen, proyector.id)).toEqual({ id: proyector.id, nombre: "Proyector 02" });
  });

  it("obtenerEquipo devuelve undefined con un id que no es de ningún equipo", async () => {
    const almacen = almacenEnMemoria();
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    expect(await obtenerEquipo(almacen, "a/b")).toBeUndefined();
    expect(await obtenerEquipo(almacen, "")).toBeUndefined();
  });

  it("obtenerEquipo sirve dentro de una transacción", async () => {
    const almacen = almacenEnMemoria();
    const equipo = await crearEquipo(almacen, "Portátil 07");
    const leido = await almacen.transaccion((tx) => obtenerEquipo(tx, equipo.id));
    expect(leido).toEqual({ id: equipo.id, nombre: "Portátil 07" });
  });
});
