import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";
import { correosDeIT, esDeIT, nombreNormalizado } from "./equipos.js";

const ANA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const IT_MAYUSCULAS: Persona = { email: "IT@Empresa.com", nombre: "IT" };
const INVENTARIO: Persona = { email: "inventario@empresa.com", nombre: "Inventario" };

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.unstubAllEnvs();
});

/** Un servidor con solo este contexto; la persona de la sesión la fija el test, como haría el inicio de sesión. */
async function servidor(almacen: Almacen, persona: Persona | null): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    request.persona = persona;
    hecho();
  });
  await instancia.register(rutas, { almacen });
  app = instancia;
  return instancia;
}

function alta(instancia: FastifyInstance, cuerpo: object) {
  return instancia.inject({ method: "POST", url: "/api/equipos", payload: cuerpo });
}

describe("cuentas de IT (HU-ACC-02)", () => {
  it("lee CORREOS_IT separada por comas, sin espacios y sin distinguir mayúsculas", () => {
    const lista = correosDeIT(" it@empresa.com , Inventario@Empresa.com,,");
    expect([...lista]).toEqual(["it@empresa.com", "inventario@empresa.com"]);
    expect(esDeIT("IT@Empresa.com", lista)).toBe(true);
    expect(esDeIT("ana.perez@empresa.com", lista)).toBe(false);
  });

  it("sin CORREOS_IT nadie es de IT", () => {
    expect(esDeIT("it@empresa.com", correosDeIT(undefined))).toBe(false);
  });

  it("IT@Empresa.com da de alta el «Portátil 07» con CORREOS_IT «it@empresa.com,inventario@empresa.com»", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const respuesta = await alta(await servidor(almacenEnMemoria(), IT_MAYUSCULAS), { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
  });

  it("cualquier cuenta de la lista es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const respuesta = await alta(await servidor(almacenEnMemoria(), INVENTARIO), { nombre: "Monitor 03" });
    expect(respuesta.statusCode).toBe(201);
  });

  it("ana.perez@empresa.com recibe 403 y el «Portátil 08» no se crea", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = almacenEnMemoria();
    const respuesta = await alta(await servidor(almacen, ANA), { nombre: "Portátil 08" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT responde 403 a todos", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta(await servidor(almacenEnMemoria(), IT_MAYUSCULAS), { nombre: "Portátil 08" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await alta(await servidor(almacenEnMemoria(), null), { nombre: "Portátil 08" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("alta de equipos", () => {
  it("rechaza un nombre vacío o que falta con 400", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const instancia = await servidor(almacenEnMemoria(), IT_MAYUSCULAS);
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}]) {
      const respuesta = await alta(instancia, cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("rechaza con 409 un nombre que solo cambia en mayúsculas o espacios", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const instancia = await servidor(almacenEnMemoria(), IT_MAYUSCULAS);
    expect((await alta(instancia, { nombre: "Portátil 07" })).statusCode).toBe(201);
    const repetido = await alta(instancia, { nombre: " portátil 07 " });
    expect(repetido.statusCode).toBe(409);
    expect(repetido.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });

  it("con dos altas a la vez del mismo nombre crea un solo equipo", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = almacenEnMemoria();
    const instancia = await servidor(almacen, IT_MAYUSCULAS);
    const respuestas = await Promise.all([alta(instancia, { nombre: "Proyector 02" }), alta(instancia, { nombre: "proyector 02" })]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("guarda el nombre sin espacios al principio ni al final", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await alta(await servidor(almacenEnMemoria(), IT_MAYUSCULAS), { nombre: "  Monitor 03 " });
    expect(respuesta.json()).toMatchObject({ nombre: "Monitor 03", estado: "disponible" });
  });

  it("normaliza el nombre sin espacios extremos y en minúsculas", () => {
    expect(nombreNormalizado(" Portátil 07 ")).toBe("portátil 07");
  });
});

describe("lo que usa prestamos", () => {
  it("listarEquipos y obtenerEquipo dan los equipos dados de alta", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const almacen = almacenEnMemoria();
    const instancia = await servidor(almacen, IT_MAYUSCULAS);
    const { id } = (await alta(instancia, { nombre: "Portátil 07" })).json<{ id: string }>();
    expect(await listarEquipos(almacen)).toEqual([{ id, nombre: "Portátil 07" }]);
    expect(await obtenerEquipo(almacen, id)).toEqual({ id, nombre: "Portátil 07" });
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
  });

  it("listarEquipos da una lista vacía sin equipos", async () => {
    expect(await listarEquipos(almacenEnMemoria())).toEqual([]);
  });
});
