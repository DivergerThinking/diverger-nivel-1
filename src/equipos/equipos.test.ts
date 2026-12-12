import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { esCuentaDeIT, listarEquipos, obtenerEquipo, rutas, type Equipo } from "./index.js";

const PERSONAS: Record<string, string> = {
  "token-it": "IT1@Empresa.com",
  "token-inventario": "inventario@empresa.com",
  "token-empleado": "empleado1@empresa.com",
};
const verificarToken = (token: string) => {
  const email = PERSONAS[token];
  return Promise.resolve(email ? { email, nombre: email } : null);
};

let app: FastifyInstance;
let almacen: Almacen;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it1@empresa.com,inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: "cliente", verificarToken, almacen, contextos: [rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

const alta = (token: string | null, cuerpo: unknown) =>
  app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: cuerpo as object,
  });

describe("esCuentaDeIT", () => {
  it("compara los correos de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIT("IT1@Empresa.com", "it1@empresa.com, inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIT("inventario@empresa.com", "it1@empresa.com, inventario@empresa.com")).toBe(true);
  });

  it("no da por IT a quien no está en la lista, ni a nadie sin lista", () => {
    expect(esCuentaDeIT("empleado1@empresa.com", "it1@empresa.com")).toBe(false);
    expect(esCuentaDeIT("it1@empresa.com", undefined)).toBe(false);
    expect(esCuentaDeIT("", "it1@empresa.com,")).toBe(false);
  });
});

describe("POST /api/equipos (HU-ACC-02)", () => {
  it("una cuenta de IT da de alta un equipo aunque su correo vaya en otras mayúsculas", async () => {
    const respuesta = await alta("token-it", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
  });

  it("cualquier cuenta de CORREOS_IT es de IT", async () => {
    expect((await alta("token-inventario", { nombre: "Monitor 03" })).statusCode).toBe(201);
  });

  it("un empleado recibe 403 «Solo IT puede hacer esto.» y no se crea el equipo", async () => {
    vi.stubEnv("CORREOS_IT", "it1@empresa.com");
    const respuesta = await alta("token-empleado", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie puede dar de alta", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta("token-it", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await alta(null, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos (HU-INV-01)", () => {
  it("rechaza un nombre vacío con 400 «Falta el nombre del equipo»", async () => {
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}]) {
      const respuesta = await alta("token-it", cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("rechaza un nombre repetido sin distinguir mayúsculas ni espacios con 409", async () => {
    await alta("token-it", { nombre: "Portátil 07" });
    const respuesta = await alta("token-it", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });

  it("de dos altas a la vez con el mismo nombre solo sale bien una", async () => {
    const respuestas = await Promise.all([alta("token-it", { nombre: "Proyector 02" }), alta("token-inventario", { nombre: "proyector 02" })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("admite nombres con caracteres que no valen en un id de documento", async () => {
    expect((await alta("token-it", { nombre: "PC 1/2" })).statusCode).toBe(201);
    expect((await alta("token-it", { nombre: "." })).statusCode).toBe(201);
    expect((await alta("token-it", { nombre: "pc 1/2" })).statusCode).toBe(409);
  });
});

describe("lo que usa el contexto prestamos", () => {
  it("listarEquipos y obtenerEquipo devuelven los equipos dados de alta", async () => {
    const creado = (await alta("token-it", { nombre: "Portátil 07" })).json<Equipo>();
    await alta("token-it", { nombre: "Monitor 03" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: expect.any(String) as string, nombre: "Monitor 03" },
      { id: creado.id, nombre: "Portátil 07" },
    ]);
    expect(await obtenerEquipo(almacen, creado.id)).toEqual({ id: creado.id, nombre: "Portátil 07" });
  });

  it("obtenerEquipo devuelve undefined si no existe el equipo", async () => {
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
  });
});
