import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { crearServidor } from "../../app/server.js";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { esCuentaDeIT } from "./cuentasIt.js";
import {
  datosDePrestamo,
  devolucionDeSolicitud,
  esFechaValida,
  ESTADOS,
  fechaEnMadrid,
  listarVencidos,
  PRESTAMOS,
  verHistorial,
  type DocumentoEstado,
  type DocumentoPrestamo,
} from "./prestamos.js";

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
    "token-empleado2": { aud: "cliente-de-la-aplicacion", email: "empleado2@empresa.com", email_verified: true },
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

describe("GET /api/prestamos/vencidos con el día de Madrid (HU-SEG-01)", () => {
  // Solo se fija Date: hoy es 2099-12-12 en Madrid, aunque en UTC todavía sea 2099-12-11.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2099-12-11T23:30:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("IT recibe 200 con el más antiguo primero, cada uno con id, nombre, persona y devolución, y sin el que vence hoy", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    await prestar(monitor, "empleado2@empresa.com", "2099-12-10");
    await prestar(portatil, "empleado1@empresa.com", "2099-12-01");
    await prestar(proyector, "empleado2@empresa.com", "2099-12-12");
    const respuesta = await vencidos("token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 07", persona: "empleado1@empresa.com", devolucion: "2099-12-01" },
      { id: monitor, nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2099-12-10" },
    ]);
  });

  it("cuenta como vencido el que vencía ayer en Madrid, aunque en UTC sea hoy", async () => {
    const monitor = await darDeAlta("Monitor 03");
    await prestar(monitor, "empleado2@empresa.com", "2099-12-11");
    expect((await vencidos("token-it")).json()).toEqual([
      { id: monitor, nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2099-12-11" },
    ]);
  });

  it("una sesión de empleado1@empresa.com recibe 403 «Solo IT puede hacer esto.»", async () => {
    const respuesta = await vencidos("token-empleado");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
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

const solicitar = (token: string | null, id: string, payload: object) =>
  app.inject({
    method: "POST",
    url: `/api/equipos/${id}/solicitud`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload,
  });

describe("POST /api/equipos/{id}/solicitud (HU-PRE-01)", () => {
  it("un empleado pide un equipo disponible y recibe 201 con el equipo reservado a su nombre", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Portátil 07",
      estado: "reservado",
      persona: "empleado1@empresa.com",
      devolucion: "2099-11-20",
    });
    expect((await consultar("token-empleado2")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "empleado1@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("guarda el préstamo reservado con el equipo, la persona y la devolución", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar("token-empleado", id, { devolucion: "2099-11-20" });
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: id, persona: "empleado1@empresa.com", devolucion: "2099-11-20", estado: "reservado" });
    const estado = await almacen.obtener<DocumentoEstado>(ESTADOS, id);
    expect(estado?.prestamoId).toBe(prestamos[0]?.id);
  });

  it("si el equipo está reservado a otra persona responde 409 «El equipo no está disponible»", async () => {
    const id = await darDeAlta("Portátil 07");
    expect((await solicitar("token-empleado2", id, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("si el equipo está prestado responde 409 «El equipo no está disponible»", async () => {
    const id = await darDeAlta("Portátil 07");
    await prestar(id, "empleado2@empresa.com", "2099-11-20");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("de dos solicitudes a la vez, una recibe 201 y la otra 409 «El equipo no está disponible»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuestas = await Promise.all([
      solicitar("token-empleado", id, { devolucion: "2099-11-20" }),
      solicitar("token-empleado2", id, { devolucion: "2099-11-20" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("si no existe el equipo responde 404 «No existe el equipo»", async () => {
    const respuesta = await solicitar("token-empleado", "no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin la fecha de devolución responde 400 «Falta la fecha de devolución»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("con una fecha que no existe responde 400 «La fecha de devolución no es válida»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("con una fecha pasada responde 400 «La fecha de devolución ya ha pasado» y el equipo sigue disponible", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect((await consultar("token-empleado")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(null, id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/solicitud valida la fecha de devolución con el día de Madrid (HU-PRE-05)", () => {
  // Solo se fija Date: hoy es 2099-11-20 en Madrid, aunque en UTC todavía sea 2099-11-19.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2099-11-19T23:30:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("con la fecha de hoy en Madrid recibe 201 con el equipo reservado y esa devolución", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ id, estado: "reservado", devolucion: "2099-11-20" });
  });

  it("con la de ayer en Madrid responde 400 «La fecha de devolución ya ha pasado», aunque en UTC sea hoy", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2099-11-19" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("con una fecha que no existe responde 400 «La fecha de devolución no es válida»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "2100-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("con un formato que no es AAAA-MM-DD responde 400 «La fecha de devolución no es válida»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, { devolucion: "20/11/2099" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("sin la fecha responde 400 «Falta la fecha de devolución» y no reserva el equipo", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await solicitar("token-empleado", id, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    expect((await consultar("token-empleado")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });
});

const entregar = (token: string | null, id: string) =>
  app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: token ? { authorization: `Bearer ${token}` } : {} });

describe("POST /api/equipos/{id}/entrega (HU-PRE-02)", () => {
  it("IT entrega un equipo reservado y recibe 200 con el equipo prestado a la misma persona y devolución", async () => {
    const id = await darDeAlta("Portátil 07");
    expect((await solicitar("token-empleado", id, { devolucion: "2099-12-20" })).statusCode).toBe(201);
    const respuesta = await entregar("token-it", id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Portátil 07",
      estado: "prestado",
      persona: "empleado1@empresa.com",
      devolucion: "2099-12-20",
    });
    expect((await consultar("token-empleado")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "prestado", persona: "empleado1@empresa.com", devolucion: "2099-12-20" },
    ]);
  });

  it("el préstamo de la solicitud pasa a prestado", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar("token-empleado", id, { devolucion: "2099-12-20" });
    await entregar("token-it", id);
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: id, persona: "empleado1@empresa.com", devolucion: "2099-12-20", estado: "prestado" });
  });

  it("si el equipo está disponible responde 409 «El equipo no está reservado»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await entregar("token-it", id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect((await consultar("token-empleado")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("si el equipo ya está prestado responde 409 «El equipo no está reservado»", async () => {
    const id = await darDeAlta("Portátil 07");
    await prestar(id, "empleado2@empresa.com", "2099-11-20");
    const respuesta = await entregar("token-it", id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("de dos entregas a la vez, una recibe 200 y la otra 409 «El equipo no está reservado»", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar("token-empleado", id, { devolucion: "2099-12-20" });
    const respuestas = await Promise.all([entregar("token-it", id), entregar("token-it", id)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("si no existe el equipo responde 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("token-it", "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar("token-empleado", id, { devolucion: "2099-12-20" });
    const respuesta = await entregar("token-empleado", id);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await almacen.obtener<DocumentoEstado>(ESTADOS, id))?.estado).toBe("reservado");
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await entregar(null, id);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

const prestarEnMostrador = (token: string | null, id: string, payload: object) =>
  app.inject({
    method: "POST",
    url: `/api/equipos/${id}/prestamo`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload,
  });

describe("POST /api/equipos/{id}/prestamo (HU-PRE-03)", () => {
  it("IT presta un equipo disponible y recibe 201 con el equipo prestado a la persona y con la devolución", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Monitor 03",
      estado: "prestado",
      persona: "empleado2@empresa.com",
      devolucion: "2099-12-20",
    });
    expect((await consultar("token-empleado")).json()).toEqual([
      { id, nombre: "Monitor 03", estado: "prestado", persona: "empleado2@empresa.com", devolucion: "2099-12-20" },
    ]);
  });

  it("guarda el préstamo prestado con el equipo, la persona y la devolución", async () => {
    const id = await darDeAlta("Monitor 03");
    await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: id, persona: "empleado2@empresa.com", devolucion: "2099-12-20", estado: "prestado" });
    expect((await almacen.obtener<DocumentoEstado>(ESTADOS, id))?.prestamoId).toBe(prestamos[0]?.id);
  });

  it("con una devolución ya pasada recibe 201 y el equipo aparece en GET /api/prestamos/vencidos", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect((await vencidos("token-it")).json()).toEqual([
      { id, nombre: "Monitor 03", persona: "empleado2@empresa.com", devolucion: "2020-11-20" },
    ]);
  });

  it("si el equipo está reservado a otra persona responde 409 «El equipo no está disponible» y sigue reservado", async () => {
    const id = await darDeAlta("Monitor 03");
    expect((await solicitar("token-empleado", id, { devolucion: "2099-12-20" })).statusCode).toBe(201);
    const respuesta = await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener<DocumentoEstado>(ESTADOS, id)).toMatchObject({ estado: "reservado", persona: "empleado1@empresa.com" });
  });

  it("si el equipo ya está prestado responde 409 «El equipo no está disponible»", async () => {
    const id = await darDeAlta("Monitor 03");
    await prestar(id, "empleado1@empresa.com", "2099-11-20");
    const respuesta = await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("sin la persona responde 400 «Faltan la persona o la fecha de devolución» y el equipo sigue disponible", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador("token-it", id, { devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    expect((await consultar("token-it")).json()).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("sin la fecha de devolución responde 400 «Faltan la persona o la fecha de devolución»", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("con una fecha que no existe responde 400 «La fecha de devolución no es válida»", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("si no existe el equipo responde 404 «No existe el equipo»", async () => {
    const respuesta = await prestarEnMostrador("token-it", "no-existe", { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("de una solicitud y un préstamo en el mostrador a la vez, uno recibe 201 y el otro 409, y el equipo queda a nombre de una sola persona", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuestas = await Promise.all([
      solicitar("token-empleado", id, { devolucion: "2099-12-20" }),
      prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganador = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>();
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
    expect((await almacen.obtener<DocumentoEstado>(ESTADOS, id))?.persona).toBe(ganador?.persona);
  });

  it("un empleado recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador("token-empleado", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestarEnMostrador(null, id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

const devolver = (token: string | null, id: string) =>
  app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: token ? { authorization: `Bearer ${token}` } : {} });

describe("POST /api/equipos/{id}/devolucion (HU-PRE-04)", () => {
  it("IT apunta la devolución de un equipo prestado y recibe 200 con el equipo disponible, sin persona ni devolución", async () => {
    const id = await darDeAlta("Proyector 02");
    await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    const respuesta = await devolver("token-it", id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Proyector 02", estado: "disponible" });
    expect((await consultar("token-empleado")).json()).toEqual([{ id, nombre: "Proyector 02", estado: "disponible" }]);
  });

  it("el préstamo queda devuelto y el equipo se puede volver a pedir", async () => {
    const id = await darDeAlta("Proyector 02");
    await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    await devolver("token-it", id);
    const prestamos = await almacen.listar<DocumentoPrestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ equipoId: id, persona: "empleado2@empresa.com", devolucion: "2099-12-20", estado: "devuelto" });
    expect(await almacen.obtener(ESTADOS, id)).toBeUndefined();
    expect((await solicitar("token-empleado", id, { devolucion: "2099-12-20" })).statusCode).toBe(201);
  });

  it("un préstamo vencido deja de estar en GET /api/prestamos/vencidos al devolverlo", async () => {
    const id = await darDeAlta("Proyector 02");
    await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2020-11-20" });
    await devolver("token-it", id);
    expect((await vencidos("token-it")).json()).toEqual([]);
  });

  it("si el equipo está reservado responde 409 «El equipo no está prestado» y sigue reservado", async () => {
    const id = await darDeAlta("Proyector 02");
    await solicitar("token-empleado", id, { devolucion: "2099-12-20" });
    const respuesta = await devolver("token-it", id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect(await almacen.obtener<DocumentoEstado>(ESTADOS, id)).toMatchObject({ estado: "reservado", persona: "empleado1@empresa.com" });
  });

  it("si el equipo está disponible responde 409 «El equipo no está prestado»", async () => {
    const id = await darDeAlta("Proyector 02");
    const respuesta = await devolver("token-it", id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("de dos devoluciones a la vez, una recibe 200 y la otra 409 «El equipo no está prestado»", async () => {
    const id = await darDeAlta("Proyector 02");
    await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-20" });
    const respuestas = await Promise.all([devolver("token-it", id), devolver("token-it", id)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("si no existe el equipo responde 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("token-it", "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const id = await darDeAlta("Proyector 02");
    await prestar(id, "empleado2@empresa.com", "2099-12-20");
    const respuesta = await devolver("token-empleado2", id);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await almacen.obtener<DocumentoEstado>(ESTADOS, id))?.estado).toBe("prestado");
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const id = await darDeAlta("Proyector 02");
    const respuesta = await devolver(null, id);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

const historial = (token: string | null, id: string) =>
  app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: token ? { authorization: `Bearer ${token}` } : {} });

describe("GET /api/equipos/{id}/historial (HU-SEG-02)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("IT recibe 200 con primero la reserva de empleado1@empresa.com y después el préstamo devuelto de empleado2@empresa.com", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2099-12-01T10:00:00Z"));
    const id = await darDeAlta("Portátil 07");
    expect((await prestarEnMostrador("token-it", id, { persona: "empleado2@empresa.com", devolucion: "2099-12-05" })).statusCode).toBe(201);
    vi.setSystemTime(new Date("2099-12-05T10:00:00Z"));
    expect((await devolver("token-it", id)).statusCode).toBe(200);
    vi.setSystemTime(new Date("2099-12-06T10:00:00Z"));
    expect((await solicitar("token-empleado", id, { devolucion: "2099-12-20" })).statusCode).toBe(201);
    const respuesta = await historial("token-it", id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "empleado1@empresa.com", devolucion: "2099-12-20", estado: "reservado" },
      { persona: "empleado2@empresa.com", devolucion: "2099-12-05", estado: "devuelto" },
    ]);
  });

  it("enseña el préstamo entregado como prestado", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar("token-empleado", id, { devolucion: "2099-12-20" });
    await entregar("token-it", id);
    expect((await historial("token-it", id)).json()).toEqual([
      { persona: "empleado1@empresa.com", devolucion: "2099-12-20", estado: "prestado" },
    ]);
  });

  it("un equipo sin préstamos tiene el historial vacío, y no enseña los de otros equipos", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const monitor = await darDeAlta("Monitor 03");
    await solicitar("token-empleado", monitor, { devolucion: "2099-12-20" });
    const respuesta = await historial("token-it", portatil);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("si no existe el equipo responde 404 «No existe el equipo»", async () => {
    const respuesta = await historial("token-it", "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado recibe 403 «Solo IT puede hacer esto.»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await historial("token-empleado", id);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await historial(null, id);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("verHistorial", () => {
  const prestamo = (id: string, equipoId: string, estado: DocumentoPrestamo["estado"], creadoEn: string): DocumentoPrestamo => ({
    id,
    equipoId,
    persona: `${id}@empresa.com`,
    devolucion: "2099-12-20",
    estado,
    creadoEn,
  });

  it("ordena del más reciente al más antiguo por la fecha de creación, no por el orden en que se guardaron", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar(PRESTAMOS, "a", prestamo("a", id, "devuelto", "2020-11-02T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "b", prestamo("b", id, "prestado", "2020-11-03T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "c", prestamo("c", id, "devuelto", "2020-11-01T10:00:00.000Z"));
    expect((await verHistorial(almacen, id)).map((p) => p.persona)).toEqual(["b@empresa.com", "a@empresa.com", "c@empresa.com"]);
  });

  it("con dos préstamos creados en el mismo instante, va primero el que no está devuelto", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar(PRESTAMOS, "a", prestamo("a", id, "reservado", "2020-11-01T10:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "b", prestamo("b", id, "devuelto", "2020-11-01T10:00:00.000Z"));
    expect((await verHistorial(almacen, id)).map((p) => p.estado)).toEqual(["reservado", "devuelto"]);
  });

  it("lanza «No existe el equipo» si el equipo no existe", async () => {
    await expect(verHistorial(almacen, "no-existe")).rejects.toThrow("No existe el equipo");
  });
});

describe("datosDePrestamo", () => {
  it("acepta una devolución pasada y quita los espacios de la persona", () => {
    expect(datosDePrestamo({ persona: " empleado2@empresa.com ", devolucion: "2020-11-20" })).toEqual({
      persona: "empleado2@empresa.com",
      devolucion: "2020-11-20",
    });
  });

  it("rechaza la persona o la fecha que faltan o vienen vacías, y la fecha que no existe", () => {
    expect(() => datosDePrestamo(null)).toThrow("Faltan la persona o la fecha de devolución");
    expect(() => datosDePrestamo({ persona: " ", devolucion: "2099-12-20" })).toThrow("Faltan la persona o la fecha de devolución");
    expect(() => datosDePrestamo({ persona: "empleado2@empresa.com", devolucion: "" })).toThrow("Faltan la persona o la fecha de devolución");
    expect(() => datosDePrestamo({ persona: "empleado2@empresa.com", devolucion: "2099-02-30" })).toThrow("La fecha de devolución no es válida");
  });
});

describe("devolucionDeSolicitud", () => {
  it("acepta la fecha de hoy y las posteriores", () => {
    expect(devolucionDeSolicitud({ devolucion: "2020-11-20" }, "2020-11-20")).toBe("2020-11-20");
    expect(devolucionDeSolicitud({ devolucion: "2020-11-21" }, "2020-11-20")).toBe("2020-11-21");
  });

  it("rechaza la de ayer, la que falta y la que no es una fecha", () => {
    expect(() => devolucionDeSolicitud({ devolucion: "2020-11-19" }, "2020-11-20")).toThrow("La fecha de devolución ya ha pasado");
    expect(() => devolucionDeSolicitud(null, "2020-11-20")).toThrow("Falta la fecha de devolución");
    expect(() => devolucionDeSolicitud({ devolucion: "" }, "2020-11-20")).toThrow("Falta la fecha de devolución");
    expect(() => devolucionDeSolicitud({ devolucion: 20201120 }, "2020-11-20")).toThrow("La fecha de devolución no es válida");
  });
});

describe("esFechaValida", () => {
  it("solo da por buenas las fechas AAAA-MM-DD del calendario", () => {
    expect(esFechaValida("2024-02-29")).toBe(true);
    expect(esFechaValida("2023-02-29")).toBe(false);
    expect(esFechaValida("2099-02-30")).toBe(false);
    expect(esFechaValida("2099-13-01")).toBe(false);
    expect(esFechaValida("20/11/2099")).toBe(false);
    expect(esFechaValida("2099-1-20")).toBe(false);
  });
});

describe("fechaEnMadrid", () => {
  it("da la fecha de Madrid, que puede ser ya el día siguiente a la de UTC", () => {
    expect(fechaEnMadrid(new Date("2020-11-20T12:00:00Z"))).toBe("2020-11-20");
    expect(fechaEnMadrid(new Date("2020-11-20T23:30:00Z"))).toBe("2020-11-21");
    expect(fechaEnMadrid(new Date("2020-07-20T22:30:00Z"))).toBe("2020-07-21");
  });
});
