import { afterEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { tokenDeCabecera, type Persona, type VerificarToken } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import {
  entregarEquipo,
  type Equipo,
  esFechaValida,
  hoyEnMadrid,
  listarEquipos,
  listarVencidos,
  pedirEquipo,
  prestarEquipo,
  PRESTAMOS,
  PRESTAMOS_ACTIVOS,
  type Prestamo,
  type PrestamoActivo,
  registrarDevolucion,
  verHistorial,
} from "./prestamos.js";

const ANA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const IT = "it@empresa.com";

/**
 * Tokens de prueba: «<cliente>:<correo>». Como el verificador de Google, solo acepta los emitidos para el cliente OAuth
 * de la aplicación; los de otro cliente no son válidos.
 */
const CLIENTE = "cliente-de-la-app";
const verificarToken: VerificarToken = (token) => {
  const [cliente, email] = token.split(":");
  return Promise.resolve(cliente === CLIENTE && email ? { email, nombre: email } : null);
};
const token = (email: string, cliente = CLIENTE) => ({ authorization: `Bearer ${cliente}:${email}` });

/** La API de equipos y préstamos con el almacén dado y el mismo inicio de sesión que app/server.ts. */
async function servidor(almacen: Almacen): Promise<FastifyInstance> {
  const app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", async (request, reply) => {
    const valor = tokenDeCabecera(request.headers.authorization);
    const persona = valor ? await verificarToken(valor) : null;
    if (!persona) return reply.code(401).send({ error: "Inicia sesión con Google." });
    request.persona = persona;
  });
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });
  return app;
}

async function darDeAlta(app: FastifyInstance, nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: token(IT), payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

let app: FastifyInstance | undefined;
afterEach(async () => {
  await app?.close();
  app = undefined;
  vi.unstubAllEnvs();
});

describe("GET /api/equipos (HU-ACC-01)", () => {
  it("una empleada con un token válido recibe 200 con la lista de equipos", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin equipos recibe 200 con una lista vacía", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("un token emitido para otro cliente OAuth recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(ANA.email, "otro-cliente") });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

async function prestar(almacen: Almacen, equipoId: string, devolucion: string): Promise<void> {
  const activo: PrestamoActivo = { equipoId, persona: ANA.email, devolucion, estado: "prestado" };
  await almacen.guardar(PRESTAMOS_ACTIVOS, equipoId, activo);
}

describe("GET /api/equipos con el estado de cada equipo (HU-INV-02)", () => {
  const LUIS = "luis.gomez@empresa.com";

  it("ve el prestado con su persona y su devolución y el disponible sin persona ni devolución", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    await prestar(almacen, portatil, "2099-11-20");
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(LUIS) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" },
      { id: proyector, nombre: "Proyector 02", estado: "disponible" },
    ]);
  });

  it("sin equipos dados de alta recibe 200 con una lista vacía", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(LUIS) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("un equipo devuelto sale disponible, sin persona ni devolución", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const proyector = await darDeAlta(app, "Proyector 02");
    await prestar(almacen, proyector, "2099-11-20");
    // Al apuntar la devolución el equipo deja de tener préstamo activo (ADR 0001).
    await almacen.borrar(PRESTAMOS_ACTIVOS, proyector);
    const respuesta = await app.inject({ url: "/api/equipos", headers: token(LUIS) });
    expect(respuesta.statusCode).toBe(200);
    const [equipo] = respuesta.json<Record<string, unknown>[]>();
    expect(equipo).toEqual({ id: proyector, nombre: "Proyector 02", estado: "disponible" });
    expect(equipo).not.toHaveProperty("persona");
    expect(equipo).not.toHaveProperty("devolucion");
  });
});

describe("GET /api/prestamos/vencidos solo para IT (HU-ACC-02)", () => {
  it("una cuenta de CORREOS_IT con otras mayúsculas recibe 200 con los vencidos", async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,Inventario@empresa.com");
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    await prestar(almacen, portatil, "2020-11-20");
    await prestar(almacen, proyector, "2099-11-20");
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: token("inventario@empresa.com") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: portatil, nombre: "Portátil 07", persona: ANA.email, devolucion: "2020-11-20" }]);
  });

  it("una cuenta que no está en CORREOS_IT recibe 403", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: token(ANA.email) });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: token(IT) });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ url: "/api/prestamos/vencidos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("listarVencidos", () => {
  it("da los prestados con devolución anterior a hoy, del más antiguo al más reciente, sin los de hoy ni los reservados", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    const monitor = await darDeAlta(app, "Monitor 03");
    const reservado = await darDeAlta(app, "Tableta 01");
    await prestar(almacen, portatil, "2026-12-05");
    await prestar(almacen, proyector, "2026-11-30");
    await prestar(almacen, monitor, "2026-12-12");
    await almacen.guardar(PRESTAMOS_ACTIVOS, reservado, { equipoId: reservado, persona: ANA.email, devolucion: "2026-11-01", estado: "reservado" });
    const vencidos = await listarVencidos(almacen, "2026-12-12");
    expect(vencidos.map((v) => v.nombre)).toEqual(["Proyector 02", "Portátil 07"]);
  });
});

describe("GET /api/prestamos/vencidos (HU-SEG-01)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  /** Fija el reloj del servidor en el instante dado: la ruta calcula hoy en Madrid a partir de él. */
  const relojEn = (instante: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(instante));
  };

  it("criterio 1: hoy 2026-12-12 en Madrid ve primero «Proyector 02» (2026-11-30) y después «Portátil 07» (2026-12-05)", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    relojEn("2026-12-12T10:00:00Z");
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    await prestar(almacen, portatil, "2026-12-05");
    await prestar(almacen, proyector, "2026-11-30");
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: token(IT) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: proyector, nombre: "Proyector 02", persona: ANA.email, devolucion: "2026-11-30" },
      { id: portatil, nombre: "Portátil 07", persona: ANA.email, devolucion: "2026-12-05" },
    ]);
  });

  it("criterio 2: hoy 2026-12-12 en Madrid, «Monitor 03» prestado hasta el 2026-12-12 no aparece", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    relojEn("2026-12-12T10:00:00Z");
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const monitor = await darDeAlta(app, "Monitor 03");
    await prestar(almacen, monitor, "2026-12-12");
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: token(IT) });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("usa el día de Madrid: a las 23:30 UTC del 11 ya es 12 en Madrid y vence lo del 11", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    relojEn("2026-12-11T23:30:00Z");
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const monitor = await darDeAlta(app, "Monitor 03");
    await prestar(almacen, monitor, "2026-12-11");
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: token(IT) });
    expect(respuesta.json<{ nombre: string }[]>().map((v) => v.nombre)).toEqual(["Monitor 03"]);
  });
});

describe("POST /api/equipos/{id}/solicitud (HU-PRE-01)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const pedir = (servidor: FastifyInstance, id: string, email: string, payload: object) =>
    servidor.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(email), payload });

  it("con el equipo disponible recibe 201 con el equipo reservado a su nombre y su devolución", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await pedir(app, id, ANA.email, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: ANA.email, devolucion: "2099-11-20" });
    const lista = await app.inject({ url: "/api/equipos", headers: token(LUIS) });
    expect(lista.json()).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: ANA.email, devolucion: "2099-11-20" }]);
    const historial = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(historial.map(({ equipoId, persona, devolucion, estado }) => ({ equipoId, persona, devolucion, estado }))).toEqual([
      { equipoId: id, persona: ANA.email, devolucion: "2099-11-20", estado: "reservado" },
    ]);
  });

  it.each([
    ["sin fecha de devolución", {}],
    ["con la fecha vacía", { devolucion: "" }],
  ])("%s recibe 400 «Falta la fecha de devolución»", async (_caso, payload) => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await pedir(app, id, ANA.email, payload);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await pedir(app, "no-existe", ANA.email, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it.each(["2026-02-30", "20-11-2099", "2099/11/20", 20991120])("la fecha %s recibe 400 «La fecha de devolución no es válida»", async (devolucion) => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await pedir(app, id, ANA.email, { devolucion });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("una fecha anterior a hoy recibe 400 «La fecha de devolución ya ha pasado»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await pedir(app, id, ANA.email, { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("con el equipo reservado a otra persona recibe 409 «El equipo no está disponible»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    expect((await pedir(app, id, LUIS, { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await pedir(app, id, ANA.email, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json()).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" }]);
  });

  it("con dos peticiones simultáneas una recibe 201 y la otra 409 «El equipo no está disponible»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    const respuestas = await Promise.all([pedir(app, id, ANA.email, { devolucion: "2099-11-20" }), pedir(app, id, LUIS, { devolucion: "2099-11-20" })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/solicitud", payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ method: "POST", url: "/api/equipos/eq-1/solicitud", payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("POST /api/equipos/{id}/entrega (HU-PRE-02)", () => {
  const entregar = (servidor: FastifyInstance, id: string, email = IT) =>
    servidor.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: token(email) });

  it("con el equipo reservado recibe 200 con el equipo prestado, la misma persona y la misma devolución", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(ANA.email), payload: { devolucion: "2099-11-20" } });
    const respuesta = await entregar(app, id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" });
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json()).toEqual([{ id, nombre: "Portátil 07", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" }]);
    const historial = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(historial.map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }))).toEqual([
      { persona: ANA.email, devolucion: "2099-11-20", estado: "prestado" },
    ]);
  });

  it("con el equipo disponible recibe 409 «El equipo no está reservado»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await entregar(app, id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("con el equipo ya prestado recibe 409 «El equipo no está reservado»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    await prestar(almacen, id, "2099-11-20");
    const respuesta = await entregar(app, id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const respuesta = await entregar(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("una cuenta que no es de IT recibe 403 y el equipo sigue reservado", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(ANA.email), payload: { devolucion: "2099-11-20" } });
    const respuesta = await entregar(app, id, ANA.email);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json<Equipo[]>()[0]?.estado).toBe("reservado");
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/entrega" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ method: "POST", url: "/api/equipos/eq-1/entrega" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("POST /api/equipos/{id}/prestamo (HU-PRE-03)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const prestarEnElMostrador = (servidor: FastifyInstance, id: string, payload: object, email = IT) =>
    servidor.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: token(email), payload });

  it("con el equipo disponible recibe 201 con el equipo prestado, la persona y la devolución", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Proyector 02");
    const respuesta = await prestarEnElMostrador(app, id, { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Proyector 02", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" });
    const lista = await app.inject({ url: "/api/equipos", headers: token(LUIS) });
    expect(lista.json()).toEqual([{ id, nombre: "Proyector 02", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" }]);
    const historial = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(historial.map(({ equipoId, persona, devolucion, estado }) => ({ equipoId, persona, devolucion, estado }))).toEqual([
      { equipoId: id, persona: ANA.email, devolucion: "2099-11-20", estado: "prestado" },
    ]);
  });

  it("con una devolución anterior a hoy recibe 201 y el préstamo aparece entre los vencidos", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    const respuesta = await prestarEnElMostrador(app, id, { persona: ANA.email, devolucion: "2020-12-01" });
    expect(respuesta.statusCode).toBe(201);
    const vencidos = await app.inject({ url: "/api/prestamos/vencidos", headers: token(IT) });
    expect(vencidos.json()).toEqual([{ id, nombre: "Proyector 02", persona: ANA.email, devolucion: "2020-12-01" }]);
  });

  it.each([
    ["sin la persona", { devolucion: "2099-11-20" }],
    ["con la persona vacía", { persona: " ", devolucion: "2099-11-20" }],
    ["sin la fecha de devolución", { persona: ANA.email }],
    ["con la fecha vacía", { persona: ANA.email, devolucion: "" }],
    ["sin cuerpo", {}],
  ])("%s recibe 400 «Faltan la persona o la fecha de devolución»", async (_caso, payload) => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    const respuesta = await prestarEnElMostrador(app, id, payload);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("con el equipo reservado a otra persona recibe 409 «El equipo no está disponible» y sigue reservado", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(LUIS), payload: { devolucion: "2099-11-20" } });
    const respuesta = await prestarEnElMostrador(app, id, { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    const lista = await app.inject({ url: "/api/equipos", headers: token(LUIS) });
    expect(lista.json()).toEqual([{ id, nombre: "Proyector 02", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" }]);
  });

  it.each(["2026-02-30", "20-11-2099", 20991120])("la fecha %s recibe 400 «La fecha de devolución no es válida»", async (devolucion) => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    const respuesta = await prestarEnElMostrador(app, id, { persona: ANA.email, devolucion });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const respuesta = await prestarEnElMostrador(app, "no-existe", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("con una solicitud y un préstamo en el mostrador a la vez, uno recibe 201 y el otro 409 «El equipo no está disponible»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Proyector 02");
    const respuestas = await Promise.all([
      app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(LUIS), payload: { devolucion: "2099-11-20" } }),
      prestarEnElMostrador(app, id, { persona: ANA.email, devolucion: "2099-11-20" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("una cuenta que no es de IT recibe 403 y el equipo sigue disponible", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    const respuesta = await prestarEnElMostrador(app, id, { persona: ANA.email, devolucion: "2099-11-20" }, ANA.email);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json<Equipo[]>()[0]?.estado).toBe("disponible");
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/prestamo", payload: { persona: ANA.email, devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ method: "POST", url: "/api/equipos/eq-1/prestamo", payload: { persona: ANA.email, devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("POST /api/equipos/{id}/devolucion (HU-PRE-04)", () => {
  const devolver = (servidor: FastifyInstance, id: string, email = IT) =>
    servidor.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: token(email) });
  const prestarEnElMostrador = (servidor: FastifyInstance, id: string) =>
    servidor.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: token(IT), payload: { persona: ANA.email, devolucion: "2099-11-20" } });

  it("con el equipo prestado recibe 200 con el equipo disponible, sin persona ni devolución", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Proyector 02");
    expect((await prestarEnElMostrador(app, id)).statusCode).toBe(201);
    const respuesta = await devolver(app, id);
    expect(respuesta.statusCode).toBe(200);
    const equipo = respuesta.json<Record<string, unknown>>();
    expect(equipo).toEqual({ id, nombre: "Proyector 02", estado: "disponible" });
    expect(equipo).not.toHaveProperty("persona");
    expect(equipo).not.toHaveProperty("devolucion");
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json()).toEqual([{ id, nombre: "Proyector 02", estado: "disponible" }]);
    const historial = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(historial.map(({ persona, devolucion, estado }) => ({ persona, devolucion, estado }))).toEqual([
      { persona: ANA.email, devolucion: "2099-11-20", estado: "devuelto" },
    ]);
  });

  it("después de la devolución el equipo se puede volver a prestar", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    await prestarEnElMostrador(app, id);
    await devolver(app, id);
    expect((await prestarEnElMostrador(app, id)).statusCode).toBe(201);
  });

  it("con el equipo reservado recibe 409 «El equipo no está prestado» y sigue reservado", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(ANA.email), payload: { devolucion: "2099-11-20" } });
    const respuesta = await devolver(app, id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json()).toEqual([{ id, nombre: "Proyector 02", estado: "reservado", persona: ANA.email, devolucion: "2099-11-20" }]);
  });

  it("con el equipo disponible recibe 409 «El equipo no está prestado»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    const respuesta = await devolver(app, id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const respuesta = await devolver(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("una cuenta que no es de IT recibe 403 y el equipo sigue prestado", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Proyector 02");
    await prestarEnElMostrador(app, id);
    const respuesta = await devolver(app, id, ANA.email);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    const lista = await app.inject({ url: "/api/equipos", headers: token(ANA.email) });
    expect(lista.json<Equipo[]>()[0]?.estado).toBe("prestado");
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/devolucion" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ method: "POST", url: "/api/equipos/eq-1/devolucion" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("GET /api/equipos/{id}/historial (HU-SEG-02)", () => {
  const LUIS = "luis.gomez@empresa.com";
  const historial = (servidor: FastifyInstance, id: string, email = IT) =>
    servidor.inject({ url: `/api/equipos/${id}/historial`, headers: token(email) });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** Fija el reloj del servidor: cada préstamo guarda el instante en que empezó. */
  const relojEn = (instante: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(instante));
  };

  it("criterio 1: ve primero el préstamo de ana.perez@empresa.com reservado y después el de luis.gomez@empresa.com devuelto", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    relojEn("2020-11-20T09:00:00Z");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: token(IT), payload: { persona: LUIS, devolucion: "2020-11-25" } });
    await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: token(IT) });
    relojEn("2020-11-26T09:00:00Z");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: token(ANA.email), payload: { devolucion: "2099-11-20" } });
    const respuesta = await historial(app, id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: ANA.email, devolucion: "2099-11-20", estado: "reservado" },
      { persona: LUIS, devolucion: "2020-11-25", estado: "devuelto" },
    ]);
  });

  it("criterio 2: un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const respuesta = await historial(app, "no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un equipo sin préstamos recibe 200 con una lista vacía, sin los préstamos de otros equipos", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    await app.inject({ method: "POST", url: `/api/equipos/${proyector}/prestamo`, headers: token(IT), payload: { persona: LUIS, devolucion: "2099-11-20" } });
    const respuesta = await historial(app, portatil);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("una cuenta que no es de IT recibe 403", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    app = await servidor(almacenEnMemoria());
    const id = await darDeAlta(app, "Portátil 07");
    const respuesta = await historial(app, id, ANA.email);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("una petición sin token recibe 401", async () => {
    app = await servidor(almacenEnMemoria());
    const respuesta = await app.inject({ url: "/api/equipos/eq-1/historial" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("la ruta responde 401 por sí misma si no hay persona", async () => {
    const solo = Fastify();
    solo.decorateRequest("persona", null);
    await solo.register(rutas, { almacen: almacenEnMemoria() });
    const respuesta = await solo.inject({ url: "/api/equipos/eq-1/historial" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    await solo.close();
  });
});

describe("verHistorial", () => {
  const LUIS = "luis.gomez@empresa.com";
  const prestamo = (id: string, equipoId: string, persona: string, estado: Prestamo["estado"], inicio: string): Prestamo => ({
    id,
    equipoId,
    persona,
    devolucion: "2099-11-20",
    estado,
    inicio,
  });

  it("ordena del más reciente al más antiguo y, en el mismo instante, pone antes el que no está devuelto", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    await almacen.guardar(PRESTAMOS, "p1", prestamo("p1", id, LUIS, "devuelto", "2020-11-01T09:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p3", prestamo("p3", id, ANA.email, "devuelto", "2020-11-10T09:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p4", prestamo("p4", id, LUIS, "prestado", "2020-11-10T09:00:00.000Z"));
    await almacen.guardar(PRESTAMOS, "p2", prestamo("p2", id, ANA.email, "devuelto", "2020-11-05T09:00:00.000Z"));
    const entradas = await verHistorial(almacen, id);
    expect(entradas.map((e) => [e.persona, e.estado])).toEqual([
      [LUIS, "prestado"],
      [ANA.email, "devuelto"],
      [ANA.email, "devuelto"],
      [LUIS, "devuelto"],
    ]);
    expect(entradas[0]).toEqual({ persona: LUIS, devolucion: "2099-11-20", estado: "prestado" });
  });

  it("con un id que no es de ningún equipo falla con «No existe el equipo»", async () => {
    await expect(verHistorial(almacenEnMemoria(), "no-existe")).rejects.toThrow("No existe el equipo");
  });
});

describe("registrarDevolucion", () => {
  it("devuelve un préstamo activo sin préstamo del historial y no cambia nada si falla", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Proyector 02");
    await almacen.guardar(PRESTAMOS_ACTIVOS, id, { equipoId: id, persona: ANA.email, devolucion: "2099-11-20", estado: "reservado" } satisfies PrestamoActivo);
    await expect(registrarDevolucion(almacen, id)).rejects.toThrow("El equipo no está prestado");
    expect(await almacen.listar(PRESTAMOS_ACTIVOS)).toHaveLength(1);
    await prestar(almacen, id, "2099-11-20");
    expect(await registrarDevolucion(almacen, id)).toEqual({ id, nombre: "Proyector 02", estado: "disponible" });
    expect(await almacen.listar(PRESTAMOS_ACTIVOS)).toEqual([]);
  });
});

describe("prestarEquipo", () => {
  it("con hoy 2026-12-12 en Madrid acepta el 2026-12-01 y el préstamo sale entre los vencidos de ese día", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Proyector 02");
    expect(await prestarEquipo(almacen, id, ANA.email, "2026-12-01")).toEqual({
      id,
      nombre: "Proyector 02",
      estado: "prestado",
      persona: ANA.email,
      devolucion: "2026-12-01",
    });
    expect(await listarVencidos(almacen, "2026-12-12")).toEqual([{ id, nombre: "Proyector 02", persona: ANA.email, devolucion: "2026-12-01" }]);
  });

  it("comprueba la persona y la fecha antes que el equipo", async () => {
    await expect(prestarEquipo(almacenEnMemoria(), "no-existe", undefined, "2099-11-20")).rejects.toThrow("Faltan la persona o la fecha de devolución");
    await expect(prestarEquipo(almacenEnMemoria(), "no-existe", ANA.email, "2026-02-30")).rejects.toThrow("La fecha de devolución no es válida");
  });
});

describe("entregarEquipo", () => {
  it("entrega un préstamo activo sin préstamo del historial y no cambia nada si falla", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    await expect(entregarEquipo(almacen, id)).rejects.toThrow("El equipo no está reservado");
    expect(await almacen.listar(PRESTAMOS_ACTIVOS)).toEqual([]);
    await almacen.guardar(PRESTAMOS_ACTIVOS, id, { equipoId: id, persona: ANA.email, devolucion: "2099-11-20", estado: "reservado" } satisfies PrestamoActivo);
    expect(await entregarEquipo(almacen, id)).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" });
  });
});

describe("pedirEquipo", () => {
  it("con hoy 2026-12-12 en Madrid rechaza el 2026-12-11 y acepta el mismo día", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const id = await darDeAlta(app, "Portátil 07");
    await expect(pedirEquipo(almacen, id, ANA.email, "2026-12-11", "2026-12-12")).rejects.toThrow("La fecha de devolución ya ha pasado");
    const equipo = await pedirEquipo(almacen, id, ANA.email, "2026-12-12", "2026-12-12");
    expect(equipo).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: ANA.email, devolucion: "2026-12-12" });
  });

  it("comprueba la fecha antes que el equipo", async () => {
    await expect(pedirEquipo(almacenEnMemoria(), "no-existe", ANA.email, undefined, "2026-12-12")).rejects.toThrow("Falta la fecha de devolución");
  });
});

describe("esFechaValida", () => {
  it("acepta las fechas que existen en AAAA-MM-DD y rechaza las demás", () => {
    expect(esFechaValida("2099-11-20")).toBe(true);
    expect(esFechaValida("2028-02-29")).toBe(true);
    expect(esFechaValida("2027-02-29")).toBe(false);
    expect(esFechaValida("2026-02-30")).toBe(false);
    expect(esFechaValida("2026-13-01")).toBe(false);
    expect(esFechaValida("2026-1-01")).toBe(false);
    expect(esFechaValida("mañana")).toBe(false);
  });
});

describe("hoyEnMadrid", () => {
  it("da la fecha de Madrid, que ya es el día siguiente cuando en UTC aún no lo es", () => {
    expect(hoyEnMadrid(new Date("2026-12-11T23:30:00Z"))).toBe("2026-12-12");
    expect(hoyEnMadrid(new Date("2026-12-12T10:00:00Z"))).toBe("2026-12-12");
  });
});

describe("listarEquipos", () => {
  it("da el estado de cada equipo con la persona y la devolución de su préstamo activo", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    app = await servidor(almacen);
    const portatil = await darDeAlta(app, "Portátil 07");
    const proyector = await darDeAlta(app, "Proyector 02");
    const activo: PrestamoActivo = { equipoId: portatil, persona: ANA.email, devolucion: "2099-11-20", estado: "prestado" };
    await almacen.guardar(PRESTAMOS_ACTIVOS, portatil, activo);
    expect(await listarEquipos(almacen)).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" },
      { id: proyector, nombre: "Proyector 02", estado: "disponible" },
    ]);
  });
});
