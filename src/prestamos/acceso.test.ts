// HU-ACC-01: quién entra a GET /api/equipos con un token de Google, con el servidor de verdad (app/server.ts) y el
// verificador de verdad (lib/auth.ts). Solo se simula la comprobación de Google y el proyecto de GCP.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";

vi.mock("google-auth-library", () => ({
  // El token de prueba dice para qué cliente OAuth se emitió, el correo y si está verificado: «cliente|correo|si».
  OAuth2Client: class {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const [aud, email, verificado] = idToken.split("|");
      if (aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      if (verificado === "caducado") return Promise.reject(new Error("Token used too late"));
      return Promise.resolve({ getPayload: () => ({ email, email_verified: verificado === "si" }) });
    }
  },
  GoogleAuth: class {
    getProjectId() {
      return Promise.resolve("prestamos-oficina");
    }
  },
}));

const CLIENTE = "cliente-de-la-aplicacion";
const EMPLEADO = `${CLIENTE}|luis.gomez@empresa.com|si`;
const INVENTARIO = `${CLIENTE}|inventario@prestamos-oficina.iam.gserviceaccount.com|si`;
const IT = `${CLIENTE}|it@empresa.com|si`;

let app: FastifyInstance;

const consultar = (token?: string) =>
  app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });

/** El nombre y el estado de cada equipo de la respuesta. */
const nombresYEstados = (cuerpo: { nombre: string; estado: string }[]) => cuerpo.map(({ nombre, estado }) => ({ nombre, estado }));

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
  app = await crearServidor({
    googleClientId: CLIENTE,
    verificarToken: verificadorGoogle(CLIENTE),
    almacen: almacenEnMemoria(),
    contextos: [rutasDeEquipos, rutas],
  });
  const alta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: `Bearer ${IT}` }, payload: { nombre: "Portátil 07" } });
  expect(alta.statusCode).toBe(201);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("entrar con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("un empleado con un token válido, verificado y del cliente de la aplicación recibe 200 con la lista de equipos (criterio 1)", async () => {
    const respuesta = await consultar(EMPLEADO);
    expect(respuesta.statusCode).toBe(200);
    expect(nombresYEstados(respuesta.json<{ nombre: string; estado: string }[]>())).toEqual([{ nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("la cuenta de servicio del inventario de IT recibe 200 con la lista de equipos (criterio 2)", async () => {
    const respuesta = await consultar(INVENTARIO);
    expect(respuesta.statusCode).toBe(200);
    expect(nombresYEstados(respuesta.json<{ nombre: string; estado: string }[]>())).toEqual([{ nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin token recibe 401 «Inicia sesión con Google.» (criterio 3)", async () => {
    const respuesta = await consultar();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token emitido para otro cliente OAuth recibe 401 «Inicia sesión con Google.» (criterio 4)", async () => {
    const respuesta = await consultar("otro-cliente|luis.gomez@empresa.com|si");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con el correo sin verificar recibe 401 «Inicia sesión con Google.» (criterio 5)", async () => {
    const respuesta = await consultar(`${CLIENTE}|luis.gomez@empresa.com|no`);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("ver los equipos y su estado (HU-SOL-01)", () => {
  it("un empleado con un token de Google caducado recibe 401 «Inicia sesión con Google.» y ningún equipo (criterio 4)", async () => {
    const respuesta = await consultar(`${CLIENTE}|luis.gomez@empresa.com|caducado`);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("reservar a IT los préstamos vencidos (HU-ACC-02)", () => {
  const vencidos = (token: string) =>
    app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: { authorization: `Bearer ${token}` } });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.» (criterio 3)", async () => {
    const respuesta = await vencidos(EMPLEADO);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("un técnico que entra como «IT@empresa.com» con CORREOS_IT «it@empresa.com,inventario@empresa.com» recibe 200", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    const respuesta = await vencidos(`${CLIENTE}|IT@empresa.com|si`);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});
