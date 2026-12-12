import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { esCuentaDeIT } from "./cuentasIt.js";
import { ESTADOS, fechaEnMadrid, listarVencidos, type DocumentoEstado } from "./prestamos.js";

const CLIENTE = "cliente-de-la-aplicacion";

/**
 * Tokens de Google simulados: lo que diría Google de cada uno. Se sustituye solo la librería de Google, así que la
 * comprobación del correo verificado y del cliente OAuth es la de lib/auth.ts, la que usa la aplicación desplegada.
 */
const TOKENS = vi.hoisted(
  (): Record<string, { aud: string; email: string; email_verified: boolean }> => ({
    "token-it": { aud: "cliente-de-la-aplicacion", email: "it1@empresa.com", email_verified: true },
    "token-it-mayusculas": { aud: "cliente-de-la-aplicacion", email: "IT1@Empresa.com", email_verified: true },
    "token-inventario": { aud: "cliente-de-la-aplicacion", email: "inventario@empresa.com", email_verified: true },
    "token-empleado": { aud: "cliente-de-la-aplicacion", email: "empleado1@empresa.com", email_verified: true },
    "token-sin-verificar": { aud: "cliente-de-la-aplicacion", email: "empleado1@empresa.com", email_verified: false },
    "token-de-otro-cliente": { aud: "otro-cliente", email: "empleado1@empresa.com", email_verified: true },
  }),
);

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

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it1@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({
    googleClientId: CLIENTE,
    verificarToken: verificadorGoogle(CLIENTE),
    almacen,
    contextos: [rutasDeEquipos, rutas],
  });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

const consultar = (token: string | null) =>
  app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });

async function darDeAlta(nombre: string): Promise<string> {
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer token-it" },
    payload: { nombre },
  });
  return respuesta.json<{ id: string }>().id;
}

describe("GET /api/equipos (HU-ACC-01)", () => {
  it("un empleado con el correo verificado recibe 200 con la lista de equipos", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await consultar("token-empleado");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin equipos, recibe 200 con la lista vacía", async () => {
    const respuesta = await consultar("token-empleado");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("sin token de identidad responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await consultar(null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con el correo sin verificar responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await consultar("token-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token emitido para otro cliente OAuth responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await consultar("token-de-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token que Google no reconoce responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await consultar("token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("enseña la persona y la devolución de un equipo reservado o prestado", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    await almacen.guardar(ESTADOS, proyector, {
      equipoId: proyector,
      estado: "prestado",
      persona: "empleado2@empresa.com",
      devolucion: "2099-11-20",
      prestamoId: "p-1",
    } satisfies DocumentoEstado);
    expect((await consultar("token-empleado")).json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "empleado2@empresa.com", devolucion: "2099-11-20" },
    ]);
  });
});

const vencidos = (token: string | null) =>
  app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: token ? { authorization: `Bearer ${token}` } : {} });

async function prestar(equipoId: string, persona: string, devolucion: string): Promise<void> {
  await almacen.guardar(ESTADOS, equipoId, {
    equipoId,
    estado: "prestado",
    persona,
    devolucion,
    prestamoId: `p-${equipoId}`,
  } satisfies DocumentoEstado);
}

describe("esCuentaDeIT", () => {
  it("compara los correos de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIT("IT1@Empresa.com", "it1@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIT("inventario@empresa.com", " it1@empresa.com , inventario@empresa.com ")).toBe(true);
  });

  it("no da por IT a quien no está en la lista, ni a nadie sin lista", () => {
    expect(esCuentaDeIT("empleado1@empresa.com", "it1@empresa.com")).toBe(false);
    expect(esCuentaDeIT("it1@empresa.com", undefined)).toBe(false);
    expect(esCuentaDeIT("", "it1@empresa.com,")).toBe(false);
  });
});

describe("GET /api/prestamos/vencidos solo para IT (HU-ACC-02)", () => {
  it("una sesión de IT1@Empresa.com recibe 200, porque los correos se comparan sin distinguir mayúsculas", async () => {
    vi.stubEnv("CORREOS_IT", "it1@empresa.com,inventario@empresa.com");
    const respuesta = await vencidos("token-it-mayusculas");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("cualquier cuenta de CORREOS_IT es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "it1@empresa.com,inventario@empresa.com");
    expect((await vencidos("token-inventario")).statusCode).toBe(200);
  });

  it("un empleado recibe 403 «Solo IT puede hacer esto.»", async () => {
    const respuesta = await vencidos("token-empleado");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await vencidos("token-it");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await vencidos(null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("a IT le enseña los préstamos con la devolución ya pasada, del más antiguo al más reciente", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    await prestar(monitor, "empleado2@empresa.com", "2020-11-20");
    await prestar(portatil, "empleado1@empresa.com", "2020-11-01");
    await prestar(proyector, "empleado2@empresa.com", "2099-11-20");
    expect((await vencidos("token-it")).json()).toEqual([
      { id: portatil, nombre: "Portátil 07", persona: "empleado1@empresa.com", devolucion: "2020-11-01" },
      { id: monitor, nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2020-11-20" },
    ]);
  });
});

describe("listarVencidos", () => {
  it("no cuenta los reservados ni los que vencen hoy", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const portatil = await darDeAlta("Portátil 07");
    await prestar(monitor, "empleado2@empresa.com", "2020-11-20");
    await almacen.guardar(ESTADOS, portatil, {
      equipoId: portatil,
      estado: "reservado",
      persona: "empleado1@empresa.com",
      devolucion: "2020-11-01",
      prestamoId: "p-2",
    } satisfies DocumentoEstado);
    expect(await listarVencidos(almacen, "2020-11-20")).toEqual([]);
    expect(await listarVencidos(almacen, "2020-11-21")).toEqual([
      { id: monitor, nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2020-11-20" },
    ]);
  });
});

describe("fechaEnMadrid", () => {
  it("da la fecha de Madrid, que puede ser ya el día siguiente a la de UTC", () => {
    expect(fechaEnMadrid(new Date("2020-11-20T12:00:00Z"))).toBe("2020-11-20");
    expect(fechaEnMadrid(new Date("2020-11-20T23:30:00Z"))).toBe("2020-11-21");
    expect(fechaEnMadrid(new Date("2020-07-20T22:30:00Z"))).toBe("2020-07-21");
  });
});
