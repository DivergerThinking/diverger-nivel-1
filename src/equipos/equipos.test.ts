import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";

// Cada token de prueba es el correo de quien llama; sin token, la petición no tiene persona (el servidor ya responde 401).
async function servidor(almacen: Almacen): Promise<FastifyInstance> {
  const app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    const email = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "")?.[1];
    request.persona = email ? { email, nombre: email } : null;
    hecho();
  });
  await app.register(rutas, { almacen });
  return app;
}

const alta = (app: FastifyInstance, email: string, cuerpo: unknown) =>
  app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: `Bearer ${email}` }, payload: cuerpo as object });

let app: FastifyInstance;
let almacen: Almacen;
beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
  almacen = almacenEnMemoria();
  app = await servidor(almacen);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("POST /api/equipos solo para IT (HU-ACC-02)", () => {
  it("una cuenta de CORREOS_IT, con otras mayúsculas, da de alta el equipo: 201 con el equipo creado", async () => {
    const respuesta = await alta(app, "IT@Empresa.com", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const equipo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(equipo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(await obtenerEquipo(almacen, equipo.id)).toEqual({ id: equipo.id, nombre: "Portátil 07" });
  });

  it("una empleada que no está en CORREOS_IT recibe 403 y no se crea nada", async () => {
    const respuesta = await alta(app, "ana.perez@empresa.com", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("la lista se lee de la configuración en cada petición", async () => {
    vi.stubEnv("CORREOS_IT", "otra@empresa.com, ana.perez@empresa.com");
    expect((await alta(app, "ana.perez@empresa.com", { nombre: "Monitor 02" })).statusCode).toBe(201);
    expect((await alta(app, "it@empresa.com", { nombre: "Monitor 03" })).statusCode).toBe(403);
  });

  it("sin CORREOS_IT nadie puede dar de alta", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta(app, "it@empresa.com", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin persona en la petición responde 403", async () => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } });
    expect(respuesta.statusCode).toBe(403);
  });
});

describe("alta de equipos (HU-EQU-01)", () => {
  it("guarda el nombre sin los espacios de los extremos", async () => {
    const respuesta = await alta(app, "it@empresa.com", { nombre: "  Proyector 01 " });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ nombre: "Proyector 01", estado: "disponible" });
  });

  it("un nombre repetido sin distinguir mayúsculas ni espacios responde 409", async () => {
    await alta(app, "it@empresa.com", { nombre: "Portátil 07" });
    const respuesta = await alta(app, "it@empresa.com", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("dos altas simultáneas con el mismo nombre crean un solo equipo", async () => {
    const [una, otra] = await Promise.all([
      alta(app, "it@empresa.com", { nombre: "Portátil 07" }),
      alta(app, "it@empresa.com", { nombre: "PORTÁTIL 07" }),
    ]);
    expect([una.statusCode, otra.statusCode].sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("un nombre vacío, en blanco o que falta responde 400", async () => {
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}, { nombre: 7 }]) {
      const respuesta = await alta(app, "it@empresa.com", cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("un nombre con «/» se da de alta y sigue siendo único", async () => {
    expect((await alta(app, "it@empresa.com", { nombre: "Cable HDMI/USB" })).statusCode).toBe(201);
    expect((await alta(app, "it@empresa.com", { nombre: "cable hdmi/usb" })).statusCode).toBe(409);
  });
});

describe("lectura para el contexto de préstamos (ADR 0004)", () => {
  it("listarEquipos devuelve los equipos con id y nombre, ordenados por nombre", async () => {
    await alta(app, "it@empresa.com", { nombre: "Portátil 07" });
    await alta(app, "it@empresa.com", { nombre: "Monitor 02" });
    const equipos = await listarEquipos(almacen);
    expect(equipos.map((e) => e.nombre)).toEqual(["Monitor 02", "Portátil 07"]);
    expect(equipos.every((e) => typeof e.id === "string" && Object.keys(e).length === 2)).toBe(true);
  });

  it("listarEquipos sin equipos devuelve la lista vacía", async () => {
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("obtenerEquipo devuelve undefined si el equipo no existe, también dentro de una transacción", async () => {
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    const { id } = (await alta(app, "it@empresa.com", { nombre: "Portátil 07" })).json<{ id: string }>();
    const dentro = await almacen.transaccion((tx) => obtenerEquipo(tx, id));
    expect(dentro).toEqual({ id, nombre: "Portátil 07" });
  });
});
