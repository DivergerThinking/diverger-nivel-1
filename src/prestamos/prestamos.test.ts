import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { listarEquipos, rutas } from "./index.js";
import { ESTADOS } from "./prestamos.js";

const CLIENTE = "cliente-de-la-aplicacion";

/**
 * Tokens de Google de prueba. El OAuth2Client falso se porta como el de verdad: rechaza un token que no conoce o que
 * se emitió para otro cliente OAuth (audience) y, si no, devuelve sus datos.
 */
const { TOKENS } = vi.hoisted(() => {
  const tokens: Record<string, { aud: string; email: string; email_verified: boolean; name?: string }> = {
    "token-ana": { aud: "cliente-de-la-aplicacion", email: "ana.perez@empresa.com", email_verified: true, name: "Ana Pérez" },
    "token-ana-sin-verificar": { aud: "cliente-de-la-aplicacion", email: "ana.perez@empresa.com", email_verified: false },
    "token-otro-cliente": { aud: "otro-cliente", email: "ana.perez@empresa.com", email_verified: true },
    "token-inventario": { aud: "cliente-de-la-aplicacion", email: "inventario@empresa.com", email_verified: true },
    "token-it": { aud: "cliente-de-la-aplicacion", email: "it@empresa.com", email_verified: true },
  };
  return { TOKENS: tokens };
});

vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken = ({ idToken, audience }: { idToken: string; audience: string }) => {
      const datos = TOKENS[idToken];
      if (!datos || datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      return Promise.resolve({ getPayload: () => datos });
    };
  },
}));

let almacen: Almacen;
let app: FastifyInstance;

function equipos(token?: string) {
  return app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

async function alta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: "Bearer token-it" }, payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), almacen, contextos: [rutasDeEquipos, rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("GET /api/equipos con la sesión de Google (HU-ACC-01)", () => {
  it("la empleada con un token válido y el correo verificado recibe 200 con la lista de equipos", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await equipos("token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin token recibe 401 con «Inicia sesión con Google.»", async () => {
    await alta("Portátil 07");
    const respuesta = await equipos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token emitido para otro cliente OAuth recibe 401 con «Inicia sesión con Google.»", async () => {
    const respuesta = await equipos("token-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con el correo sin verificar recibe 401 con «Inicia sesión con Google.»", async () => {
    const respuesta = await equipos("token-ana-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token que Google no reconoce recibe 401 con «Inicia sesión con Google.»", async () => {
    const respuesta = await equipos("token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la cuenta de servicio del inventario de IT, en CORREOS_IT, recibe 200 con la lista de equipos", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await equipos("token-inventario");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });
});

describe("GET /api/equipos: ver los equipos y su estado (HU-INV-02)", () => {
  it("la empleada recibe 200 con «Portátil 07» disponible y «Monitor 03» prestado con su persona y devolución", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    await almacen.guardar(ESTADOS, monitor, { id: monitor, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await equipos("token-ana");
    expect(respuesta.statusCode).toBe(200);
    const lista = respuesta.json<Array<Record<string, unknown>>>();
    expect(lista).toHaveLength(2);
    expect(lista.find((e) => e.id === portatil)).toEqual({ id: portatil, nombre: "Portátil 07", estado: "disponible" });
    expect(lista.find((e) => e.id === monitor)).toEqual({
      id: monitor,
      nombre: "Monitor 03",
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("un equipo disponible aparece sin los campos persona y devolución", async () => {
    await alta("Portátil 07");
    const respuesta = await equipos("token-ana");
    expect(respuesta.statusCode).toBe(200);
    const [portatil] = respuesta.json<Array<Record<string, unknown>>>();
    expect(portatil?.nombre).toBe("Portátil 07");
    expect(portatil).not.toHaveProperty("persona");
    expect(portatil).not.toHaveProperty("devolucion");
  });

  it("sin token recibe 401 con «Inicia sesión con Google.» y ninguna lista de equipos", async () => {
    await alta("Portátil 07");
    const respuesta = await equipos();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(respuesta.body).not.toContain("Portátil 07");
  });
});

describe("listarEquipos", () => {
  it("sin equipos devuelve una lista vacía", async () => {
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("un equipo disponible va sin persona ni devolución; uno prestado, con las dos", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    await almacen.guardar(ESTADOS, monitor, { id: monitor, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
    ]);
  });
});
