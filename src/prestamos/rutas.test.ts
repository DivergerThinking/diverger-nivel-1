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
  "token-luis": { aud: CLIENTE, email: "luis.gomez@empresa.com", email_verified: true, name: "Luis Gómez" },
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

function solicitar(id: string, payload: object, token: string | null = "token-ana") {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/solicitud`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload,
  });
}

describe("POST /api/equipos/{id}/solicitud (HU-PRE-01)", () => {
  it("una empleada pide un equipo disponible y recibe 201 con el equipo reservado a su nombre", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });

    const lista = await consultar("token-ana");
    expect(lista.json()).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }]);
  });

  it("con una fecha de devolución pasada recibe 400 y el equipo sigue disponible", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(id, { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect((await consultar("token-ana")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con una fecha que no existe recibe 400 «La fecha de devolución no es válida»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(id, { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("con el cuerpo {} recibe 400 «Falta la fecha de devolución»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(id, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("un equipo prestado a otra persona recibe 409 «El equipo no está disponible»", async () => {
    const id = await darDeAlta("Monitor 02");
    await almacen.guardar(ESTADOS, id, {
      equipoId: id,
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
      prestamoActivo: "p-1",
    } satisfies DocumentoEstado);
    const respuesta = await solicitar(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("un equipo ya reservado no se puede volver a pedir", async () => {
    const id = await darDeAlta("Portátil 07");
    expect((await solicitar(id, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await solicitar(id, { devolucion: "2099-11-21" }, "token-inventario");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await solicitar("no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin sesión recibe 401 y no reserva nada", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(id, { devolucion: "2099-11-20" }, null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
  });

  it("de dos solicitudes a la vez sobre el mismo equipo una recibe 201 y la otra 409", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuestas = await Promise.all([solicitar(id, { devolucion: "2099-11-20" }), solicitar(id, { devolucion: "2099-11-20" }, "token-inventario")]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
  });
});

describe("peticiones simultáneas sobre el mismo equipo (HU-PRE-05)", () => {
  it("de dos solicitudes a la vez una recibe 201 con el equipo reservado a su nombre y la otra 409 «El equipo no está disponible»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuestas = await Promise.all([solicitar(id, { devolucion: "2099-11-20" }), solicitar(id, { devolucion: "2099-11-20" }, "token-inventario")]);
    const ganadora = respuestas.find((r) => r.statusCode === 201);
    const perdedora = respuestas.find((r) => r.statusCode === 409);
    expect(ganadora).toBeDefined();
    expect(perdedora?.json()).toEqual({ error: "El equipo no está disponible" });
    const reservado = ganadora?.json<{ persona: string }>();
    expect(reservado).toMatchObject({ id, nombre: "Portátil 07", estado: "reservado", devolucion: "2099-11-20" });
    expect(["ana.perez@empresa.com", "inventario@empresa.com"]).toContain(reservado?.persona);
    expect((await consultar("token-ana")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: reservado?.persona, devolucion: "2099-11-20" }]);
  });

  it("de una solicitud y un préstamo en el mostrador a la vez uno recibe 201, el otro 409 y el equipo queda a nombre de una sola persona", async () => {
    const id = await darDeAlta("Portátil 07");
    const [solicitud, prestamo] = await Promise.all([
      solicitar(id, { devolucion: "2099-11-20" }),
      app.inject({
        method: "POST",
        url: `/api/equipos/${id}/prestamo`,
        headers: { authorization: "Bearer token-inventario" },
        payload: { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
      }),
    ]);
    expect([solicitud.statusCode, prestamo.statusCode].sort()).toEqual([201, 409]);
    const perdedora = solicitud.statusCode === 409 ? solicitud : prestamo;
    expect(perdedora.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = (solicitud.statusCode === 201 ? solicitud : prestamo).json<{ persona: string; estado: string }>();
    const lista = (await consultar("token-ana")).json<{ persona: string; estado: string }[]>();
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ id, persona: ganadora.persona, estado: ganadora.estado });
  });
});

function entregar(id: string, token: string | null = "token-inventario") {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("POST /api/equipos/{id}/entrega (HU-PRE-02)", () => {
  it("un técnico de IT entrega un equipo reservado y recibe 200 con el equipo prestado a la misma persona y devolución", async () => {
    const id = await darDeAlta("Portátil 07");
    expect((await solicitar(id, { devolucion: "2099-11-20" })).statusCode).toBe(201);

    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await consultar("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo disponible recibe 409 «El equipo no está reservado»", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect((await consultar("token-ana")).json()).toEqual([{ id, nombre: "Proyector 01", estado: "disponible" }]);
  });

  it("un equipo ya prestado recibe 409 «El equipo no está reservado»", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar(id, { devolucion: "2099-11-20" });
    expect((await entregar(id)).statusCode).toBe(200);
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("una cuenta que no es de IT recibe 403 y el equipo sigue reservado", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar(id, { devolucion: "2099-11-20" });
    const respuesta = await entregar(id, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await consultar("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("sin sesión recibe 401", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await entregar(id, null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function prestar(id: string, payload: object, token: string | null = "token-inventario") {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/prestamo`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload,
  });
}

describe("POST /api/equipos/{id}/prestamo (HU-PRE-03)", () => {
  it("un técnico de IT presta un equipo disponible y recibe 201 con el equipo prestado a la persona hasta la devolución", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await consultar("token-ana")).json()).toEqual([
      { id, nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("con una fecha de devolución pasada recibe 201 y el préstamo ya aparece entre los vencidos", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect((await vencidos()).json()).toEqual([{ id, nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" }]);
  });

  it("sin la persona recibe 400 «Faltan la persona o la fecha de devolución» y el equipo sigue disponible", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    expect((await consultar("token-ana")).json()).toEqual([{ id, nombre: "Proyector 01", estado: "disponible" }]);
  });

  it("sin la fecha recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("con una fecha que no existe recibe 400 «La fecha de devolución no es válida»", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("un equipo reservado por otra persona recibe 409 «El equipo no está disponible» y sigue reservado", async () => {
    const id = await darDeAlta("Portátil 07");
    expect((await solicitar(id, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await prestar(id, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect((await consultar("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("una cuenta que no es de IT recibe 403 y el equipo sigue disponible", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await consultar("token-ana")).json()).toEqual([{ id, nombre: "Proyector 01", estado: "disponible" }]);
  });

  it("sin sesión recibe 401", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }, null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function devolver(id: string, token: string | null = "token-inventario") {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("POST /api/equipos/{id}/devolucion (HU-PRE-04)", () => {
  it("un técnico de IT apunta la devolución de un equipo prestado y recibe 200 con el equipo disponible, sin persona ni devolución", async () => {
    const id = await darDeAlta("Proyector 01");
    expect((await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" })).statusCode).toBe(201);

    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(200);
    const equipo = respuesta.json<Record<string, unknown>>();
    expect(equipo).toEqual({ id, nombre: "Proyector 01", estado: "disponible" });
    expect(equipo).not.toHaveProperty("persona");
    expect(equipo).not.toHaveProperty("devolucion");
    expect((await consultar("token-ana")).json()).toEqual([{ id, nombre: "Proyector 01", estado: "disponible" }]);
  });

  it("un equipo devuelto con la devolución pasada ya no aparece entre los vencidos", async () => {
    const id = await darDeAlta("Proyector 01");
    await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect((await devolver(id)).statusCode).toBe(200);
    expect((await vencidos()).json()).toEqual([]);
  });

  it("un equipo reservado recibe 409 «El equipo no está prestado» y sigue reservado", async () => {
    const id = await darDeAlta("Portátil 07");
    expect((await solicitar(id, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect((await consultar("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("una cuenta que no es de IT recibe 403 y el equipo sigue prestado", async () => {
    const id = await darDeAlta("Proyector 01");
    await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await devolver(id, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await consultar("token-ana")).json()).toEqual([
      { id, nombre: "Proyector 01", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("sin sesión recibe 401", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await devolver(id, null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function vencidos(token: string | null = "token-inventario") {
  return app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("GET /api/prestamos/vencidos", () => {
  it("IT ve los equipos prestados con la devolución pasada, del más antiguo al más reciente", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 01");
    const monitor = await darDeAlta("Monitor 02");
    const prestado = (equipoId: string, persona: string, devolucion: string): DocumentoEstado => ({
      equipoId,
      estado: "prestado",
      persona,
      devolucion,
      prestamoActivo: `p-${equipoId}`,
    });
    await almacen.guardar(ESTADOS, portatil, prestado(portatil, "luis.gomez@empresa.com", "2020-12-10"));
    await almacen.guardar(ESTADOS, proyector, prestado(proyector, "ana.perez@empresa.com", "2020-12-01"));
    await almacen.guardar(ESTADOS, monitor, prestado(monitor, "ana.perez@empresa.com", "2099-11-20"));

    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: proyector, nombre: "Proyector 01", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
      { id: portatil, nombre: "Portátil 07", persona: "luis.gomez@empresa.com", devolucion: "2020-12-10" },
    ]);
  });

  it("una cuenta que no es de IT recibe 403", async () => {
    const respuesta = await vencidos("token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión recibe 401", async () => {
    const respuesta = await vencidos(null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function historial(id: string, token: string | null = "token-inventario") {
  return app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("GET /api/equipos/{id}/historial (HU-SEG-02)", () => {
  it("IT recibe 200 con primero el préstamo reservado de luis.gomez@empresa.com y después el devuelto de ana.perez@empresa.com", async () => {
    const id = await darDeAlta("Proyector 01");
    expect((await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2026-12-01" })).statusCode).toBe(201);
    expect((await devolver(id)).statusCode).toBe(200);
    expect((await solicitar(id, { devolucion: "2099-11-20" }, "token-luis")).statusCode).toBe(201);

    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "ana.perez@empresa.com", devolucion: "2026-12-01", estado: "devuelto" },
    ]);
  });

  it("un equipo sin préstamos recibe 200 con la lista vacía", async () => {
    const id = await darDeAlta("Monitor 02");
    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await historial("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("una cuenta que no es de IT recibe 403 y no ve quién tuvo el equipo", async () => {
    const id = await darDeAlta("Proyector 01");
    await prestar(id, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await historial(id, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(respuesta.body).not.toContain("luis.gomez@empresa.com");
  });

  it("sin sesión recibe 401", async () => {
    const id = await darDeAlta("Proyector 01");
    const respuesta = await historial(id, null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
