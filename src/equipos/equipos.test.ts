import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";

const CORREOS_IT = "it@empresa.com,Soporte@empresa.com";
const IT = "soporte@empresa.com";
const ANA = "ana.perez@empresa.com";

let almacen: Almacen;
let app: FastifyInstance;

/** Un servidor con solo las rutas de equipos; la persona sale de la cabecera x-correo, como haría el token. */
async function servidor(): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    const email = request.headers["x-correo"];
    request.persona = typeof email === "string" ? { email, nombre: email } : null;
    hecho();
  });
  await instancia.register(rutas, { almacen });
  return instancia;
}

const alta = (email: string, cuerpo: unknown) =>
  app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": email }, payload: cuerpo as object });

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", CORREOS_IT);
  almacen = almacenEnMemoria();
  app = await servidor();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("POST /api/equipos", () => {
  it("un técnico de IT da de alta un equipo: 201 con el id, el nombre y el estado disponible (HU-INV-01)", async () => {
    const respuesta = await alta(IT, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const cuerpo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(cuerpo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(await obtenerEquipo(almacen, cuerpo.id)).toEqual({ id: cuerpo.id, nombre: "Portátil 07" });
  });

  it("la cuenta de IT se reconoce aunque CORREOS_IT la escriba con mayúsculas (HU-ACC-02)", async () => {
    expect((await alta("SOPORTE@empresa.com", { nombre: "Monitor 03" })).statusCode).toBe(201);
  });

  it("una empleada que no está en CORREOS_IT recibe 403 y el equipo no se crea (HU-ACC-02)", async () => {
    const respuesta = await alta(ANA, { nombre: "Monitor 03" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie da de alta equipos (HU-ACC-02)", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta(IT, { nombre: "Monitor 03" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("con el nombre vacío o sin nombre, 400 «Falta el nombre del equipo» (HU-INV-01)", async () => {
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}, { nombre: 7 }]) {
      const respuesta = await alta(IT, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("un nombre que ya existe sin distinguir mayúsculas ni espacios recibe 409 (HU-INV-01)", async () => {
    await alta(IT, { nombre: "Portátil 07" });
    const respuesta = await alta(IT, { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("dos altas simultáneas con el mismo nombre normalizado crean un solo equipo (ADR 0002)", async () => {
    const respuestas = await Promise.all([alta(IT, { nombre: "Portátil 07" }), alta(IT, { nombre: " portátil 07 " })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });
});

describe("listarEquipos y obtenerEquipo", () => {
  it("listan los equipos por nombre y dan uno por su id", async () => {
    const proyector = (await alta(IT, { nombre: "Proyector 01" })).json<{ id: string }>();
    const portatil = (await alta(IT, { nombre: "Portátil 07" })).json<{ id: string }>();
    expect(await listarEquipos(almacen)).toEqual([
      { id: portatil.id, nombre: "Portátil 07" },
      { id: proyector.id, nombre: "Proyector 01" },
    ]);
    expect(await obtenerEquipo(almacen, proyector.id)).toEqual({ id: proyector.id, nombre: "Proyector 01" });
  });

  it("obtenerEquipo devuelve undefined si no existe", async () => {
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
  });
});
