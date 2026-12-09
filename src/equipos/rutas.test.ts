import Fastify, { type FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos } from "./equipos.js";
import { rutas } from "./rutas.js";

const IT = "it@empresa.com";
const EMPLEADO = "luis.garcia@empresa.com";

let almacen: Almacen;
let app: FastifyInstance;

/** Una aplicación con las rutas del contexto y la persona del correo que se pasa, como la deja el servidor. */
async function conPersona(email: string): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request) => {
    request.persona = { email, nombre: email };
    return Promise.resolve();
  });
  await instancia.register(rutas, { almacen });
  return instancia;
}

beforeEach(() => {
  vi.stubEnv("CORREOS_IT", IT);
  almacen = almacenEnMemoria();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("POST /api/equipos", () => {
  it("da de alta el equipo con su estado disponible a una cuenta de IT", async () => {
    app = await conPersona("IT@Empresa.com");
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } });
    expect(respuesta.statusCode).toBe(201);
    const equipos = await listarEquipos(almacen);
    expect(equipos).toHaveLength(1);
    expect(respuesta.json()).toEqual({ id: equipos[0]?.id, nombre: "Portátil 07", estado: "disponible" });
  });

  it("responde 403 a un empleado y no crea el equipo", async () => {
    app = await conPersona(EMPLEADO);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toHaveLength(0);
  });

  it("responde 400 si falta el nombre, aunque lo pida IT", async () => {
    app = await conPersona(IT);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "" } });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
  });

  it("responde 409 si ya hay un equipo con ese nombre", async () => {
    app = await conPersona(IT);
    await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } });
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: " portátil 07 " } });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });
});
