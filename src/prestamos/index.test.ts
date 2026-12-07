import { afterEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { verificadorGoogle } from "../../lib/auth.js";
import { crearServidor } from "../../app/server.js";
import { rutas } from "./index.js";

const { verificarIdToken } = vi.hoisted(() => ({ verificarIdToken: vi.fn() }));
vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken = verificarIdToken;
  },
}));

const CLIENTE = "cliente-de-la-aplicacion";
let app: FastifyInstance;

afterEach(async () => {
  await app.close();
  verificarIdToken.mockReset();
});

/** Un token que Google da por bueno con estos datos del correo. */
function tokenCon(datos: { email: string; email_verified: boolean }) {
  verificarIdToken.mockResolvedValueOnce({ getPayload: () => ({ ...datos, name: "Ana" }) });
}

describe("inicio de sesión de las rutas de préstamos (HU-ACC-01)", () => {
  it("sin token responde 401 con «Inicia sesión con Google.»", async () => {
    app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), contextos: [rutas] });
    const respuesta = await app.inject("/api/equipos");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token de un correo sin verificar responde 401 con el mismo mensaje", async () => {
    tokenCon({ email: "ana.perez@empresa.com", email_verified: false });
    app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), contextos: [rutas] });
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-sin-verificar" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token emitido para otro cliente OAuth responde 401 con el mismo mensaje", async () => {
    verificarIdToken.mockRejectedValueOnce(new Error("Wrong recipient, payload audience != requiredAudience"));
    app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), contextos: [rutas] });
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-de-otro-cliente" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token válido de un correo verificado deja pasar la petición", async () => {
    tokenCon({ email: "ana.perez@empresa.com", email_verified: true });
    app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), contextos: [rutas] });
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-bueno" } });
    expect(respuesta.statusCode).not.toBe(401);
  });
});
