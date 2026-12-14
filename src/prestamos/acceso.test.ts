import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { PRESTAMOS_ACTIVOS } from "./equipos.js";
import { rutas } from "./index.js";

// Google simulado: cada token de prueba lleva su cliente OAuth (aud), su correo y si está verificado. Como la biblioteca
// real, rechaza el token emitido para otro cliente.
vi.mock("google-auth-library", () => {
  interface Datos {
    aud: string;
    email: string;
    email_verified: boolean;
  }
  const tokens: Record<string, Datos | undefined> = {
    "token-ana": { aud: "cliente-app", email: "ana.perez@empresa.com", email_verified: true },
    "token-it": { aud: "cliente-app", email: "it@empresa.com", email_verified: true },
    "token-otro-cliente": { aud: "otro-cliente", email: "ana.perez@empresa.com", email_verified: true },
    "token-sin-verificar": { aud: "cliente-app", email: "ana.perez@empresa.com", email_verified: false },
  };
  class OAuth2Client {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const datos = tokens[idToken];
      if (!datos) return Promise.reject(new Error("Token no válido"));
      if (datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      return Promise.resolve({ getPayload: () => datos });
    }
  }
  return { OAuth2Client };
});

const pedirEquipos = (app: FastifyInstance, token?: string) =>
  app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });

let app: FastifyInstance;
let almacen: Almacen;
beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({
    googleClientId: "cliente-app",
    verificarToken: verificadorGoogle("cliente-app"),
    almacen,
    contextos: [rutasDeEquipos, rutas],
  });
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("entrar con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("una empleada con un token válido y el correo verificado recibe 200 con la lista de equipos", async () => {
    const alta = await app.inject({
      method: "POST",
      url: "/api/equipos",
      headers: { authorization: "Bearer token-it" },
      payload: { nombre: "Portátil 07" },
    });
    const { id } = alta.json<{ id: string }>();
    await almacen.guardar(PRESTAMOS_ACTIVOS, id, { equipoId: id, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });

    const respuesta = await pedirEquipos(app, "token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id, nombre: "Portátil 07", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("sin equipos, la empleada recibe 200 con la lista vacía", async () => {
    const respuesta = await pedirEquipos(app, "token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una petición sin token recibe 401", async () => {
    const respuesta = await pedirEquipos(app);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token de Google emitido para otro cliente OAuth recibe 401", async () => {
    const respuesta = await pedirEquipos(app, "token-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token de Google válido con el correo sin verificar recibe 401", async () => {
    const respuesta = await pedirEquipos(app, "token-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token que Google no reconoce recibe 401", async () => {
    const respuesta = await pedirEquipos(app, "token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
