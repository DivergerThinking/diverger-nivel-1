import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { ESTADOS, type DocumentoEstado } from "./prestamos.js";

const CLIENTE = "cliente-de-la-aplicacion";

interface DatosToken {
  aud: string;
  email: string;
  email_verified: boolean;
  name?: string;
}

// Los tokens de identidad de Google que conoce el doble de google-auth-library: como Google, rechaza los de otro cliente.
const TOKENS: Record<string, DatosToken> = {
  "token-ana": { aud: CLIENTE, email: "ana.perez@empresa.com", email_verified: true, name: "Ana Pérez" },
  "token-luis-sin-verificar": { aud: CLIENTE, email: "luis.gomez@empresa.com", email_verified: false },
  "token-ana-otro-cliente": { aud: "otro-cliente", email: "ana.perez@empresa.com", email_verified: true },
  "token-inventario": { aud: CLIENTE, email: "inventario@empresa.com", email_verified: true },
};

vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken({ idToken, audience }: { idToken: string; audience: string }) {
      const datos = TOKENS[idToken];
      if (!datos) return Promise.reject(new Error("Token de identidad no válido"));
      if (datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
      return Promise.resolve({ getPayload: () => datos });
    }
  },
}));

let app: FastifyInstance;
let almacen: Almacen;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), almacen, contextos: [rutasEquipos, rutas] });
});

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

function consultar(token: string | null) {
  return app.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

async function darDeAlta(nombre: string): Promise<string> {
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer token-inventario" },
    payload: { nombre },
  });
  return respuesta.json<{ id: string }>().id;
}

describe("GET /api/equipos con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("una empleada con el correo verificado y el token del cliente de la aplicación recibe 200 con la lista de equipos", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    await almacen.guardar(ESTADOS, proyector, {
      equipoId: proyector,
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: "p-1",
    } satisfies DocumentoEstado);

    const respuesta = await consultar("token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("sin equipos responde 200 con la lista vacía", async () => {
    const respuesta = await consultar("token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una petición sin token recibe 401", async () => {
    const respuesta = await consultar(null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token con el correo sin verificar recibe 401", async () => {
    const respuesta = await consultar("token-luis-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token con el correo verificado pero emitido para otro cliente OAuth recibe 401", async () => {
    const respuesta = await consultar("token-ana-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("sin token, con el prefijo /api codificado en la URL, recibe 401 y no ve los correos de nadie", async () => {
    const id = await darDeAlta("Proyector 02");
    await almacen.guardar(ESTADOS, id, {
      equipoId: id,
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: "p-1",
    } satisfies DocumentoEstado);
    for (const url of ["/%61pi/equipos", "/%61%70%69/equipos", "/api/%65quipos"]) {
      const respuesta = await app.inject({ method: "GET", url });
      expect(respuesta.statusCode).toBe(401);
      expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
      expect(respuesta.body).not.toContain("luis.gomez@empresa.com");
    }
  });

  it("un token que no es de Google recibe 401", async () => {
    const respuesta = await consultar("inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la cuenta de servicio del inventario con un token válido del cliente de la aplicación recibe 200 con la lista", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await consultar("token-inventario");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });
});

describe("GET /api/equipos con el estado de cada equipo (HU-INV-02)", () => {
  it("un equipo disponible va sin persona ni devolución y uno reservado con su persona y su devolución", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const monitor = await darDeAlta("Monitor 02");
    await almacen.guardar(ESTADOS, monitor, {
      equipoId: monitor,
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: "p-1",
    } satisfies DocumentoEstado);

    const respuesta = await consultar("token-ana");
    expect(respuesta.statusCode).toBe(200);
    const equipos = respuesta.json<Record<string, unknown>[]>();
    // El inventario los da ordenados por nombre.
    expect(equipos).toEqual([
      { id: monitor, nombre: "Monitor 02", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
    ]);
    expect(equipos[1]).not.toHaveProperty("persona");
    expect(equipos[1]).not.toHaveProperty("devolucion");
  });

  it("sin ningún equipo dado de alta responde 200 con una lista vacía", async () => {
    const respuesta = await consultar("token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});
