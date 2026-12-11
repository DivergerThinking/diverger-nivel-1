import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { verificadorGoogle, type Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas } from "./index.js";
import { listarEquipos } from "./prestamos.js";

interface DatosDelToken {
  aud: string;
  email: string;
  email_verified: boolean;
  name?: string;
}

const { CLIENTE_DE_LA_APLICACION, verifyIdToken } = vi.hoisted(() => {
  const cliente = "cliente-de-la-aplicacion.apps.googleusercontent.com";
  /** Tokens de Google de prueba: el cliente OAuth para el que se emitieron y si el correo está verificado. */
  const tokens: Record<string, DatosDelToken> = {
    "token-de-ana": { aud: cliente, email: "ana.perez@empresa.com", email_verified: true, name: "Ana" },
    "token-de-otro-cliente": { aud: "otro-cliente.apps.googleusercontent.com", email: "ana.perez@empresa.com", email_verified: true },
    "token-sin-verificar": { aud: cliente, email: "ana.perez@empresa.com", email_verified: false },
  };
  // Como la biblioteca real: falla con un token desconocido o emitido para otro cliente OAuth.
  const verificar = ({ idToken, audience }: { idToken: string; audience: string }) => {
    const datos = tokens[idToken];
    if (!datos) return Promise.reject(new Error("Wrong number of segments in token"));
    if (datos.aud !== audience) return Promise.reject(new Error("Wrong recipient, payload audience != requiredAudience"));
    return Promise.resolve({ getPayload: () => datos });
  };
  return { CLIENTE_DE_LA_APLICACION: cliente, verifyIdToken: verificar };
});

// Google, simulado con los tokens de prueba.
vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    verifyIdToken = verifyIdToken;
  },
}));

const ANA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
});

/** El servidor de la aplicación con la verificación de Google y solo este contexto. */
async function aplicacion(almacen: Almacen): Promise<FastifyInstance> {
  app = await crearServidor({
    googleClientId: CLIENTE_DE_LA_APLICACION,
    verificarToken: verificadorGoogle(CLIENTE_DE_LA_APLICACION),
    almacen,
    contextos: [rutas],
  });
  return app;
}

/** Un servidor con solo este contexto; la persona de la sesión la fija el test, como haría el inicio de sesión. */
async function servidor(almacen: Almacen, persona: Persona | null): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    request.persona = persona;
    hecho();
  });
  await instancia.register(rutas, { almacen });
  app = instancia;
  return instancia;
}

function verEquipos(instancia: FastifyInstance, token?: string) {
  return instancia.inject({ method: "GET", url: "/api/equipos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

/** Un almacén con el «Portátil 07» dado de alta, como lo guarda el contexto equipos. */
async function conPortatil(): Promise<Almacen> {
  const almacen = almacenEnMemoria();
  await almacen.guardar("equipos_equipos", "pc-07", { id: "pc-07", nombre: "Portátil 07" });
  return almacen;
}

describe("entrar con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("ana.perez@empresa.com con un token válido y el correo verificado recibe 200 con la lista de equipos", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-de-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: "pc-07", nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin token de identidad recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token de Google emitido para otro cliente OAuth recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-de-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token válido de ana.perez@empresa.com con el correo sin verificar recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token que no es de Google recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await verEquipos(await aplicacion(await conPortatil()), "token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 si llega sin persona en la sesión", async () => {
    const respuesta = await verEquipos(await servidor(await conPortatil(), null));
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("lista de equipos con su estado", () => {
  it("sin equipos da una lista vacía", async () => {
    const respuesta = await verEquipos(await servidor(almacenEnMemoria(), ANA));
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("da la persona y la devolución del préstamo activo y nada de los devueltos", async () => {
    const almacen = await conPortatil();
    await almacen.guardar("equipos_equipos", "mon-03", { id: "mon-03", nombre: "Monitor 03" });
    await almacen.guardar("equipos_equipos", "pro-02", { id: "pro-02", nombre: "Proyector 02" });
    await almacen.guardar("prestamos_prestamos", "p1", {
      id: "p1", equipoId: "mon-03", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado", creado: "2020-11-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_prestamos", "p2", {
      id: "p2", equipoId: "pro-02", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "prestado", creado: "2020-11-02T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_prestamos", "p0", {
      id: "p0", equipoId: "pc-07", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto", creado: "2020-10-01T10:00:00.000Z",
    });
    await almacen.guardar("prestamos_ocupaciones", "mon-03", { prestamoId: "p1" });
    await almacen.guardar("prestamos_ocupaciones", "pro-02", { prestamoId: "p2" });
    expect(await listarEquipos(almacen)).toEqual([
      { id: "mon-03", nombre: "Monitor 03", estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      { id: "pc-07", nombre: "Portátil 07", estado: "disponible" },
      { id: "pro-02", nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });
});
