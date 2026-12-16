// HU-ACC-03: el inventario de IT usa la API con el token de identidad de su cuenta de servicio, verificado por
// lib/auth.ts como lo hace el servidor de la aplicación. Solo se simula Google: el token de una cuenta de servicio
// lleva el correo verificado y no lleva nombre, y su biblioteca rechaza uno emitido para otro cliente OAuth.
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
const INVENTARIO = "inventario@empresa.iam.gserviceaccount.com";
const OTRA = "otra@empresa.iam.gserviceaccount.com";
const MARTA = "marta.ruiz@empresa.com";

let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", `${MARTA},${INVENTARIO}`);
  TOKENS.clear();
  TOKENS.set("token-de-inventario", { aud: CLIENTE, email: INVENTARIO, email_verified: true });
  TOKENS.set("token-de-otra", { aud: CLIENTE, email: OTRA, email_verified: true });
  TOKENS.set("token-de-inventario-para-otra-aplicacion", { aud: OTRO_CLIENTE, email: INVENTARIO, email_verified: true });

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
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

function llamar(method: "GET" | "POST", url: string, token: string, payload?: object) {
  return app.inject({ method, url, headers: { authorization: `Bearer ${token}` }, ...(payload ? { payload } : {}) });
}

async function nombresEnLaLista(): Promise<string[]> {
  const respuesta = await llamar("GET", "/api/equipos", "token-de-inventario");
  expect(respuesta.statusCode).toBe(200);
  return respuesta.json<{ nombre: string }[]>().map((e) => e.nombre);
}

describe("HU-ACC-03: conectar el inventario de IT a la API", () => {
  it("criterio 1: «inventario@empresa.iam.gserviceaccount.com», en CORREOS_IT, da de alta «Portátil 20»: 201 disponible", async () => {
    const respuesta = await llamar("POST", "/api/equipos", "token-de-inventario", { nombre: "Portátil 20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 20", estado: "disponible" });
  });

  it("criterio 2: la cuenta de servicio pide «Portátil 21» hasta el 2099-11-20 y queda reservado a su nombre", async () => {
    const alta = await llamar("POST", "/api/equipos", "token-de-inventario", { nombre: "Portátil 21" });
    const { id } = alta.json<{ id: string }>();
    const respuesta = await llamar("POST", `/api/equipos/${id}/solicitud`, "token-de-inventario", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 21", estado: "reservado", persona: INVENTARIO, devolucion: "2099-11-20" });
  });

  it("criterio 3: «otra@empresa.iam.gserviceaccount.com», fuera de CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y el equipo no se crea", async () => {
    const respuesta = await llamar("POST", "/api/equipos", "token-de-otra", { nombre: "Portátil 22" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await nombresEnLaLista()).not.toContain("Portátil 22");
  });

  it("la cuenta de servicio de IT también hace las operaciones de IT de préstamos: presta, devuelve y ve los vencidos", async () => {
    const { id } = (await llamar("POST", "/api/equipos", "token-de-inventario", { nombre: "Monitor 12" })).json<{ id: string }>();
    const prestamo = await llamar("POST", `/api/equipos/${id}/prestamo`, "token-de-inventario", {
      persona: MARTA,
      devolucion: "2020-01-10",
    });
    expect(prestamo.statusCode).toBe(201);
    const vencidos = await llamar("GET", "/api/prestamos/vencidos", "token-de-inventario");
    expect(vencidos.statusCode).toBe(200);
    expect(vencidos.json()).toEqual([{ id, nombre: "Monitor 12", persona: MARTA, devolucion: "2020-01-10" }]);
    const devolucion = await llamar("POST", `/api/equipos/${id}/devolucion`, "token-de-inventario");
    expect(devolucion.statusCode).toBe(200);
    expect(devolucion.json()).toEqual({ id, nombre: "Monitor 12", estado: "disponible" });
  });

  it("una cuenta de servicio fuera de CORREOS_IT sí pide equipos, como cualquier empleado, pero no ve los vencidos", async () => {
    const { id } = (await llamar("POST", "/api/equipos", "token-de-inventario", { nombre: "Proyector 03" })).json<{ id: string }>();
    const solicitud = await llamar("POST", `/api/equipos/${id}/solicitud`, "token-de-otra", { devolucion: "2099-11-20" });
    expect(solicitud.statusCode).toBe(201);
    expect(solicitud.json()).toMatchObject({ estado: "reservado", persona: OTRA });
    const vencidos = await llamar("GET", "/api/prestamos/vencidos", "token-de-otra");
    expect(vencidos.statusCode).toBe(403);
    expect(vencidos.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("con un token de la cuenta de servicio emitido para otro cliente OAuth recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await llamar("GET", "/api/equipos", "token-de-inventario-para-otra-aplicacion");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
