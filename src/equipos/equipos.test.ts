import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { esCuentaDeIT, listarEquipos, normalizarNombre, obtenerEquipo, rutas } from "./index.js";

const IT = "it@empresa.com";
const ANA = "ana.perez@empresa.com";

let almacen: Almacen;
let app: FastifyInstance;

/** Un servidor con solo este contexto; la persona es el correo de la cabecera x-correo, como si viniera del token. */
async function servidor(): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    const correo = request.headers["x-correo"];
    request.persona = typeof correo === "string" ? { email: correo, nombre: correo } : null;
    hecho();
  });
  await instancia.register(rutas, { almacen });
  return instancia;
}

function alta(correo: string, cuerpo: unknown) {
  return app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": correo }, payload: cuerpo as object });
}

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", `${IT},inventario@empresa.com`);
  almacen = almacenEnMemoria();
  app = await servidor();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("POST /api/equipos (HU-INV-01)", () => {
  it("IT da de alta un equipo y recibe 201 con su id, su nombre y el estado «disponible»", async () => {
    const respuesta = await alta(IT, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const equipo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(equipo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(await obtenerEquipo(almacen, equipo.id)).toEqual({ id: equipo.id, nombre: "Portátil 07" });
  });

  it("compara CORREOS_IT sin distinguir mayúsculas: «IT@empresa.com» deja dar de alta a it@empresa.com", async () => {
    vi.stubEnv("CORREOS_IT", "IT@empresa.com");
    const respuesta = await alta(IT, { nombre: "Monitor 03" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ nombre: "Monitor 03", estado: "disponible" });
  });

  it("rechaza con 409 un nombre que solo cambia en mayúsculas o espacios en los extremos", async () => {
    expect((await alta(IT, { nombre: "Portátil 07" })).statusCode).toBe(201);
    const respuesta = await alta(IT, { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("de dos altas a la vez con el mismo nombre, solo una sale bien", async () => {
    const [una, otra] = await Promise.all([alta(IT, { nombre: "Proyector 02" }), alta(IT, { nombre: "PROYECTOR 02" })]);
    expect([una.statusCode, otra.statusCode].sort((a, b) => a - b)).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it.each([{ nombre: "" }, { nombre: "   " }, {}, { nombre: 7 }])("rechaza con 400 el cuerpo %j", async (cuerpo) => {
    const respuesta = await alta(IT, cuerpo);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
  });

  it("responde 403 a quien no está en CORREOS_IT y no crea el equipo", async () => {
    const respuesta = await alta(ANA, { nombre: "Proyector 02" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    expect((await alta(IT, { nombre: "Proyector 02" })).statusCode).toBe(403);
  });
});

describe("lo que usan otros contextos", () => {
  it("obtenerEquipo devuelve undefined si el equipo no existe o el id no es de un equipo", async () => {
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    expect(await obtenerEquipo(almacen, "a/b")).toBeUndefined();
    expect(await obtenerEquipo(almacen, "")).toBeUndefined();
  });

  it("obtenerEquipo sirve dentro de una transacción", async () => {
    const { id } = (await alta(IT, { nombre: "Portátil 07" })).json<{ id: string }>();
    const equipo = await almacen.transaccion((tx) => obtenerEquipo(tx, id));
    expect(equipo).toEqual({ id, nombre: "Portátil 07" });
  });

  it("listarEquipos devuelve todos los equipos ordenados por nombre", async () => {
    await alta(IT, { nombre: "Proyector 02" });
    await alta(IT, { nombre: "Monitor 03" });
    expect((await listarEquipos(almacen)).map((e) => e.nombre)).toEqual(["Monitor 03", "Proyector 02"]);
  });

  it("normalizarNombre quita los espacios de los extremos y las mayúsculas", () => {
    expect(normalizarNombre(" portátil 07 ")).toBe(normalizarNombre("Portátil 07"));
  });

  it("esCuentaDeIT lee una lista separada por comas, sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIT("it@empresa.com", " IT@empresa.com , inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIT("inventario@empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIT(ANA, "it@empresa.com")).toBe(false);
    expect(esCuentaDeIT("", "it@empresa.com,")).toBe(false);
  });
});
