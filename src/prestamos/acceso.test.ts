// HU-ACC-01: las rutas del contexto con el verificador de Google de verdad (lib/auth.ts), conectado como lo hace el
// servidor de la aplicación. Solo se simula Google: como su biblioteca, rechaza un token emitido para otro cliente OAuth.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { tokenDeCabecera, verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";

interface DatosDelToken {
  aud: string;
  email: string;
  email_verified: boolean;
  name?: string;
}

const { TOKENS } = vi.hoisted(() => ({ TOKENS: new Map<string, DatosDelToken>() }));

vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const datos = TOKENS.get(idToken);
      if (!datos) return Promise.reject(new Error("Token no válido"));
      if (datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      return Promise.resolve({ getPayload: () => datos });
    }
  },
}));

const CLIENTE = "cliente-de-prestamos.apps.googleusercontent.com";
const OTRO_CLIENTE = "cliente-de-otra-aplicacion.apps.googleusercontent.com";
const MARTA = "marta.ruiz@empresa.com";
const LUIS = "luis.gomez@empresa.com";
const SIN_SESION = { error: "Inicia sesión con Google." };

let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", MARTA);
  TOKENS.clear();
  TOKENS.set("token-de-marta", { aud: CLIENTE, email: MARTA, email_verified: true, name: "Marta" });
  TOKENS.set("token-de-luis", { aud: CLIENTE, email: LUIS, email_verified: true, name: "Luis" });
  TOKENS.set("token-de-luis-para-otra-aplicacion", { aud: OTRO_CLIENTE, email: LUIS, email_verified: true });
  TOKENS.set("token-de-luis-sin-verificar", { aud: CLIENTE, email: LUIS, email_verified: false });

  const verificar = verificadorGoogle(CLIENTE);
  const almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", async (request) => {
    const token = tokenDeCabecera(request.headers.authorization);
    request.persona = token ? await verificar(token) : null;
  });
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });

  const alta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer token-de-marta" },
    payload: { nombre: "Portátil 07" },
  });
  expect(alta.statusCode).toBe(201);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

function lista(token?: string) {
  return app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("HU-ACC-01: entrar con la cuenta de Google", () => {
  it("con su token de Google verificado, «luis.gomez@empresa.com» entra y ve los equipos", async () => {
    const respuesta = await lista("token-de-luis");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json<{ nombre: string }[]>().map((e) => e.nombre)).toEqual(["Portátil 07"]);
  });

  it("sin token recibe 401 «Inicia sesión con Google.» y ningún dato de los equipos", async () => {
    const respuesta = await lista();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
    expect(respuesta.body).not.toContain("Portátil 07");
  });

  it("con un token emitido para el cliente OAuth de otra aplicación recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await lista("token-de-luis-para-otra-aplicacion");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
    expect(respuesta.body).not.toContain("Portátil 07");
  });

  it("con un token de «luis.gomez@empresa.com» con el correo sin verificar recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await lista("token-de-luis-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
    expect(respuesta.body).not.toContain("Portátil 07");
  });

  it("con un token que Google no reconoce recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await lista("token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual(SIN_SESION);
  });
});
