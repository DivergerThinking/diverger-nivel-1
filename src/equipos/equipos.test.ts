import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { esCuentaDeIt } from "./equipos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";

const PERSONAS: Record<string, { email: string; nombre: string }> = {
  "token-it": { email: "IT@empresa.com", nombre: "IT" },
  "token-inventario": { email: "inventario@empresa.com", nombre: "Inventario" },
  "token-luis": { email: "luis.gomez@empresa.com", nombre: "Luis Gómez" },
};

let app: FastifyInstance;
let almacen: Almacen;

/** El servidor con solo este contexto; la persona sale del token, como hace app/server.ts tras verificarlo. */
async function servidor(): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, done) => {
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "")?.[1] ?? "";
    request.persona = PERSONAS[token] ?? null;
    done();
  });
  await instancia.register(rutas, { almacen });
  return instancia;
}

const alta = (token: string, cuerpo: unknown) =>
  app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: `Bearer ${token}` }, payload: cuerpo as object });

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await servidor();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("esCuentaDeIt", () => {
  it("reconoce los correos de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIt("IT@empresa.com", "it@empresa.com, inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIt("inventario@empresa.com", "it@empresa.com, Inventario@Empresa.com ")).toBe(true);
  });

  it("rechaza los demás correos, una lista vacía y una persona sin correo", () => {
    expect(esCuentaDeIt("luis.gomez@empresa.com", "it@empresa.com")).toBe(false);
    expect(esCuentaDeIt("it@empresa.com", undefined)).toBe(false);
    expect(esCuentaDeIt("it@empresa.com", "")).toBe(false);
    expect(esCuentaDeIt(undefined, "it@empresa.com")).toBe(false);
    expect(esCuentaDeIt("", ",")).toBe(false);
  });
});

describe("POST /api/equipos (HU-ACC-02 y HU-PRE-01)", () => {
  it("un técnico que entra como «IT@empresa.com» da de alta el «Portátil 07»: 201 y estado «disponible» (HU-ACC-02, criterio 1)", async () => {
    const respuesta = await alta("token-it", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const equipo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(equipo.nombre).toBe("Portátil 07");
    expect(equipo.estado).toBe("disponible");
    expect(typeof equipo.id).toBe("string");
    expect(equipo.id).not.toBe("");
  });

  it("la otra cuenta de CORREOS_IT también puede dar de alta", async () => {
    expect((await alta("token-inventario", { nombre: "Monitor 03" })).statusCode).toBe(201);
  });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.» y no se crea nada (HU-ACC-02, criterio 2)", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    const respuesta = await alta("token-luis", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta("token-it", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("el 403 va antes que la validación del nombre", async () => {
    const respuesta = await alta("token-luis", {});
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin nombre o con el nombre vacío responde 400 «Falta el nombre del equipo»", async () => {
    for (const cuerpo of [{}, { nombre: "" }, { nombre: "   " }, { nombre: 7 }]) {
      const respuesta = await alta("token-it", cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
  });

  it("un nombre repetido sin distinguir mayúsculas ni espacios responde 409 «Ya hay un equipo con ese nombre»", async () => {
    expect((await alta("token-it", { nombre: "Portátil 07" })).statusCode).toBe(201);
    const respuesta = await alta("token-it", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });

  it("dos altas a la vez con el mismo nombre: una recibe 201 y la otra 409", async () => {
    const [una, otra] = await Promise.all([alta("token-it", { nombre: "Portátil 07" }), alta("token-inventario", { nombre: "PORTÁTIL 07" })]);
    expect([una.statusCode, otra.statusCode].sort()).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("acepta nombres con caracteres que no valen como id de documento", async () => {
    expect((await alta("token-it", { nombre: "Portátil 07/2" })).statusCode).toBe(201);
    expect((await alta("token-it", { nombre: "." })).statusCode).toBe(201);
  });
});

describe("listarEquipos y obtenerEquipo (los usa prestamos)", () => {
  it("listan y obtienen los equipos dados de alta con su nombre tal como llegó", async () => {
    const { id } = (await alta("token-it", { nombre: " Portátil 07 " })).json<{ id: string }>();
    expect(await listarEquipos(almacen)).toEqual([{ id, nombre: " Portátil 07 " }]);
    expect(await obtenerEquipo(almacen, id)).toEqual({ id, nombre: " Portátil 07 " });
  });

  it("obtenerEquipo devuelve undefined si no existe, también dentro de una transacción", async () => {
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    expect(await almacen.transaccion((tx) => obtenerEquipo(tx, "no-existe"))).toBeUndefined();
  });
});
