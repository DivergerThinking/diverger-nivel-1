import { Writable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { listarEquiposConEstado, rutas } from "./index.js";
import { SITUACIONES } from "./prestamos.js";

const IT = "it@empresa.com";
const ANA = "ana.perez@empresa.com";

describe("GET /api/equipos (HU-ACC-01)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;
  let registro: string[];

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    almacen = almacenEnMemoria();
    registro = [];
    const salida = new Writable({
      write(trozo: Buffer, _codificacion, hecho) {
        registro.push(trozo.toString());
        hecho();
      },
    });
    app = Fastify({ logger: { level: "info", stream: salida } });
    app.decorateRequest("persona", null);
    // Hace de verificador del token: la cabecera x-email es el correo de un token válido; sin ella no hay sesión.
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  it("criterio 1: ana.perez@empresa.com recibe 200 con la lista y la operación se atribuye a su correo", async () => {
    await altaDeEquipo("Portátil 07");
    const respuesta = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" }]);
    const operacion = registro
      .map((linea) => JSON.parse(linea) as { operacion?: string; persona?: string })
      .find((entrada) => entrada.operacion === "prestamos.listarEquipos");
    expect(operacion?.persona).toBe(ANA);
  });

  it("criterio 2: una petición sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await app.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("criterio 3: un token de otro cliente OAuth, que el verificador rechaza, recibe 401 «Inicia sesión con Google.»", async () => {
    // El verificador (lib/auth.ts) comprueba la audiencia y no da persona para un token de otro cliente.
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-de-otro-cliente" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("sin equipos dados de alta la lista está vacía", async () => {
    const respuesta = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});

describe("listarEquiposConEstado", () => {
  it("da cada equipo por nombre con su estado, y persona y devolución solo si está reservado o prestado", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = { email: IT, nombre: "IT" };
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    const alta = async (nombre: string) =>
      (await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre } })).json<{ id: string }>().id;
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    const camara = await alta("Cámara 01");
    const tableta = await alta("Tableta 02");
    await app.close();
    vi.unstubAllEnvs();

    await almacen.guardar(SITUACIONES, portatil, { id: portatil, estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    await almacen.guardar(SITUACIONES, monitor, { id: monitor, estado: "prestado", persona: IT, devolucion: "2020-11-20" });
    await almacen.guardar(SITUACIONES, tableta, { id: tableta, estado: "disponible" });

    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: camara, nombre: "Cámara 01", estado: "disponible" },
      { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: IT, devolucion: "2020-11-20" },
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" },
      { id: tableta, nombre: "Tableta 02", estado: "disponible" },
    ]);
  });
});
