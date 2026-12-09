import type { FastifyInstance, FastifyPluginAsync } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria } from "../../lib/datos.js";
import { esCuentaDeIT, soloIT } from "./it.js";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("esCuentaDeIT", () => {
  it("reconoce las cuentas de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com, inventario@empresa.com");
    expect(esCuentaDeIT("IT@Empresa.com")).toBe(true);
    expect(esCuentaDeIT("inventario@empresa.com")).toBe(true);
  });

  it("no reconoce a quien no está en CORREOS_IT", () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    expect(esCuentaDeIT("luis.garcia@empresa.com")).toBe(false);
  });

  it("sin CORREOS_IT, ninguna cuenta es de IT", () => {
    vi.stubEnv("CORREOS_IT", "");
    expect(esCuentaDeIT("it@empresa.com")).toBe(false);
  });
});

describe("soloIT", () => {
  const IT: Persona = { email: "IT@Empresa.com", nombre: "IT" };
  const EMPLEADO: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
  const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": EMPLEADO };
  const verificarToken = (token: string) => Promise.resolve(PERSONAS[token] ?? null);

  // Una ruta de prueba con la guardia: el contexto todavía no tiene ninguna ruta de IT.
  const rutaDePrueba: FastifyPluginAsync = (app) => {
    app.get("/api/prueba-it", { preHandler: soloIT }, () => ({ ok: true }));
    return Promise.resolve();
  };

  let app: FastifyInstance;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com");
    app = await crearServidor({
      googleClientId: "cliente",
      verificarToken,
      almacen: almacenEnMemoria(),
      contextos: [rutaDePrueba],
    });
  });

  afterEach(async () => {
    await app.close();
  });

  const con = (token: string) => ({ authorization: `Bearer ${token}` });

  it("deja pasar a una cuenta de IT, sin distinguir mayúsculas", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/prueba-it", headers: con("token-it") });
    expect(respuesta.statusCode).toBe(200);
  });

  it("responde 403 con el mensaje de la API a quien no está en CORREOS_IT", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/prueba-it", headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sigue respondiendo 401 sin token, antes que la comprobación de IT", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/prueba-it" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
