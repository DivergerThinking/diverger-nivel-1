import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { ESTADOS, equiposConEstado, type EstadoEquipo } from "./prestamos.js";
import { rutas } from "./index.js";

/** Lo que Google diría de cada token: para qué cliente OAuth se emitió, el correo y si está verificado. */
const { CLIENTE, TOKENS } = vi.hoisted(() => {
  const cliente = "cliente-de-la-aplicacion.apps.googleusercontent.com";
  const tokens: Record<string, { aud: string; email: string; email_verified: boolean; name: string }> = {
    "token-ana": { aud: cliente, email: "ana.perez@empresa.com", email_verified: true, name: "Ana Pérez" },
    "token-it": { aud: cliente, email: "tecnico@empresa.com", email_verified: true, name: "Técnico" },
    "token-otro-cliente": { aud: "otro-cliente.apps.googleusercontent.com", email: "ana.perez@empresa.com", email_verified: true, name: "Ana Pérez" },
    "token-sin-verificar": { aud: cliente, email: "ana.perez@empresa.com", email_verified: false, name: "Ana Pérez" },
  };
  return { CLIENTE: cliente, TOKENS: tokens };
});

// La biblioteca de Google, sin red: rechaza un token desconocido o emitido para otro cliente, como verifyIdToken.
vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const datos = TOKENS[idToken];
      if (!datos) return Promise.reject(new Error("Token no válido"));
      if (datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      return Promise.resolve({ getPayload: () => datos });
    }
  },
}));

let app: FastifyInstance;
let almacen: Almacen;

function pedir(url: string, token?: string) {
  return app.inject({ method: "GET", url, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

async function darDeAlta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: "Bearer token-it" }, payload: { nombre } });
  expect(respuesta.statusCode).toBe(201);
  return respuesta.json<{ id: string }>().id;
}

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "tecnico@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), almacen, contextos: [rutasDeEquipos, rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("entrar con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("ana.perez@empresa.com, con el correo verificado, ve la lista de equipos y entra a su nombre", async () => {
    await darDeAlta("Portátil 07");
    const equipos = await pedir("/api/equipos", "token-ana");
    expect(equipos.statusCode).toBe(200);
    expect(equipos.json()).toEqual([{ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" }]);
    const yo = await pedir("/api/yo", "token-ana");
    expect(yo.json()).toEqual({ email: "ana.perez@empresa.com", nombre: "Ana Pérez" });
  });

  it("GET /api/equipos sin token responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("GET /api/equipos con un token de Google emitido para otro cliente OAuth responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos", "token-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("GET /api/equipos con un token del cliente de la aplicación y el correo sin verificar responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos", "token-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token que Google no reconoce responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos", "token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("ver los equipos y su estado (HU-ACC-02)", () => {
  it("un empleado recibe 200 con el «Portátil 07» disponible sin persona ni devolución y el «Proyector 02» prestado a luis.gomez@empresa.com hasta el 2099-11-20", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    const prestado: EstadoEquipo = { idEquipo: proyector, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, proyector, prestado);
    const respuesta = await pedir("/api/equipos", "token-ana");
    expect(respuesta.statusCode).toBe(200);
    const equipos = respuesta.json<Record<string, string>[]>();
    expect(equipos).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
    expect(equipos[0]).not.toHaveProperty("persona");
    expect(equipos[0]).not.toHaveProperty("devolucion");
  });

  it("sin ningún equipo dado de alta, un empleado recibe 200 con una lista vacía", async () => {
    const respuesta = await pedir("/api/equipos", "token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});

describe("equiposConEstado", () => {
  it("sin equipos da una lista vacía", async () => {
    expect(await equiposConEstado(almacen)).toEqual([]);
  });

  it("da cada equipo con su estado; los reservados o prestados, con la persona y la fecha de devolución", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    const prestado: EstadoEquipo = { idEquipo: proyector, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, proyector, prestado);
    expect(await equiposConEstado(almacen)).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });
});
