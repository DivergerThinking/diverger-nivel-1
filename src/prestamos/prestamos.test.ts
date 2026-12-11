import { Writable } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { listarEquiposConEstado, rutas } from "./index.js";
import {
  ErrorDePrestamos,
  esCuentaDeIt,
  esFechaReal,
  HISTORIAL,
  hoyEnMadrid,
  listarHistorial,
  listarVencidos,
  SITUACIONES,
  solicitarEquipo,
  type EntradaHistorial,
} from "./prestamos.js";

const IT = "it@empresa.com";
const ANA = "ana.perez@empresa.com";
const INVENTARIO = "inventario@empresa.com";

describe("API exacta para el inventario de IT (EN-ACC-01)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", `${IT},${INVENTARIO}`);
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  it("criterio 1: la cuenta del inventario recibe 200 con id, nombre y estado, y persona y devolucion si está reservado o prestado", async () => {
    const libre = await altaDeEquipo("Cámara 01");
    const reservado = await altaDeEquipo("Monitor 03");
    const prestado = await altaDeEquipo("Portátil 07");
    await almacen.guardar(SITUACIONES, reservado, { id: reservado, estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    await almacen.guardar(SITUACIONES, prestado, { id: prestado, estado: "prestado", persona: IT, devolucion: "2020-11-20" });

    const respuesta = await app.inject({ url: "/api/equipos", headers: { "x-email": INVENTARIO } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: libre, nombre: "Cámara 01", estado: "disponible" },
      { id: reservado, nombre: "Monitor 03", estado: "reservado", persona: ANA, devolucion: "2099-11-20" },
      { id: prestado, nombre: "Portátil 07", estado: "prestado", persona: IT, devolucion: "2020-11-20" },
    ]);
  });

  it("criterio 2: POST /api/equipos/no-existe/solicitud recibe 404 con el cuerpo {\"error\": \"No existe el equipo\"}", async () => {
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/no-existe/solicitud",
      headers: { "x-email": INVENTARIO },
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("la solicitud de un equipo disponible responde 201 con el equipo reservado y abre su entrada del historial", async () => {
    const id = await altaDeEquipo("Portátil 07");
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: { "x-email": ANA },
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    const historial = await almacen.listar<EntradaHistorial>(HISTORIAL);
    expect(historial).toEqual([
      { id: expect.any(String) as string, idEquipo: id, persona: ANA, devolucion: "2099-11-20", estado: "reservado", creada: expect.any(String) as string },
    ]);
  });

  it("la solicitud de un equipo ya reservado responde 409 «El equipo no está disponible»", async () => {
    const id = await altaDeEquipo("Portátil 07");
    await almacen.guardar(SITUACIONES, id, { id, estado: "reservado", persona: IT, devolucion: "2099-11-20" });
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: { "x-email": ANA },
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("de dos solicitudes a la vez del mismo equipo, una recibe 201 y la otra 409", async () => {
    const id = await altaDeEquipo("Portátil 07");
    const pedir = (email: string) =>
      app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { "x-email": email }, payload: { devolucion: "2099-11-20" } });
    const respuestas = await Promise.all([pedir(ANA), pedir(IT)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it.each([
    [{}, "Falta la fecha de devolución"],
    [{ devolucion: "" }, "Falta la fecha de devolución"],
    [{ devolucion: "2026-02-30" }, "La fecha de devolución no es válida"],
    [{ devolucion: "20/11/2099" }, "La fecha de devolución no es válida"],
    [{ devolucion: 20991120 }, "La fecha de devolución no es válida"],
    [{ devolucion: "2020-11-20" }, "La fecha de devolución ya ha pasado"],
  ])("la solicitud con %j responde 400 «%s»", async (payload, mensaje) => {
    const id = await altaDeEquipo("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { "x-email": ANA }, payload });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: mensaje });
    expect(await almacen.obtener(SITUACIONES, id)).toBeUndefined();
  });

  it("HU-SOL-02 criterio 5: con hoy 2026-12-11 en Madrid, la devolución 2026-12-10 da 400 «La fecha de devolución ya ha pasado» y la de hoy vale", async () => {
    const id = await altaDeEquipo("Portátil 07");
    const pedida = solicitarEquipo(almacen, id, ANA, "2026-12-10", "2026-12-11");
    await expect(pedida).rejects.toBeInstanceOf(ErrorDePrestamos);
    await expect(pedida).rejects.toMatchObject({ status: 400, message: "La fecha de devolución ya ha pasado" });
    expect(await almacen.obtener(SITUACIONES, id)).toBeUndefined();

    expect(await solicitarEquipo(almacen, id, ANA, "2026-12-11", "2026-12-11")).toEqual({
      id,
      nombre: "Portátil 07",
      estado: "reservado",
      persona: ANA,
      devolucion: "2026-12-11",
    });
  });

  it("la solicitud sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/no-existe/solicitud", payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("esFechaReal", () => {
  it("acepta solo AAAA-MM-DD que sea un día del calendario", () => {
    expect(esFechaReal("2099-11-20")).toBe(true);
    expect(esFechaReal("2024-02-29")).toBe(true);
    expect(esFechaReal("2026-02-30")).toBe(false);
    expect(esFechaReal("2099-13-01")).toBe(false);
    expect(esFechaReal("2099-11-20T00:00")).toBe(false);
    expect(esFechaReal("mañana")).toBe(false);
  });
});

describe("GET /api/equipos (HU-ACC-01)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;
  let registro: string[];

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    almacen = almacenEnMemoria();
    registro = [];
    const salida = new Writable({
      write(trozo: Buffer, _codificacion, hecho) {
        registro.push(trozo.toString());
        hecho();
      },
    });
    app = Fastify({ logger: { level: "info", stream: salida } });
    app.decorateRequest("persona", null);
    // Hace de verificador del token: la cabecera x-email es el correo de un token válido; sin ella no hay sesión.
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  it("criterio 1: ana.perez@empresa.com recibe 200 con la lista y la operación se atribuye a su correo", async () => {
    await altaDeEquipo("Portátil 07");
    const respuesta = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" }]);
    const operacion = registro
      .map((linea) => JSON.parse(linea) as { operacion?: string; persona?: string })
      .find((entrada) => entrada.operacion === "prestamos.listarEquipos");
    expect(operacion?.persona).toBe(ANA);
  });

  it("criterio 2: una petición sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await app.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("criterio 3: un token de otro cliente OAuth, que el verificador rechaza, recibe 401 «Inicia sesión con Google.»", async () => {
    // El verificador (lib/auth.ts) comprueba la audiencia y no da persona para un token de otro cliente.
    const respuesta = await app.inject({ url: "/api/equipos", headers: { authorization: "Bearer token-de-otro-cliente" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("sin equipos dados de alta la lista está vacía", async () => {
    const respuesta = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});

describe("Ver los equipos y su estado (HU-SOL-01)", () => {
  const LUIS = "luis.gomez@empresa.com";
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  it("criterio 1: un empleado ve «Portátil 07» disponible y «Proyector 02» prestado a luis.gomez@empresa.com con devolución 2099-11-20", async () => {
    const portatil = await altaDeEquipo("Portátil 07");
    const proyector = await altaDeEquipo("Proyector 02");
    await almacen.guardar(SITUACIONES, proyector, { id: proyector, estado: "prestado", persona: LUIS, devolucion: "2099-11-20" });

    const respuesta = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: LUIS, devolucion: "2099-11-20" },
    ]);
  });

  it("criterio 2: una petición sin token recibe 401 «Inicia sesión con Google.» y no ve ningún equipo", async () => {
    await altaDeEquipo("Portátil 07");
    const respuesta = await app.inject({ url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(respuesta.body).not.toContain("Portátil 07");
  });
});

describe("GET /api/prestamos/vencidos solo para IT (HU-ACC-02)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  it("criterio 1: la cuenta IT@Empresa.com, en CORREOS_IT sin distinguir mayúsculas, recibe 200 con la lista de vencidos", async () => {
    const alta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre: "Portátil 07" } });
    const id = alta.json<{ id: string }>().id;
    await almacen.guardar(SITUACIONES, id, { id, estado: "prestado", persona: ANA, devolucion: "2020-11-20" });
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: { "x-email": "IT@Empresa.com" } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", persona: ANA, devolucion: "2020-11-20" }]);
  });

  it("criterio 2: ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.»", async () => {
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: { "x-email": ANA } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("la lista de IT se lee de la configuración del despliegue: sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos", headers: { "x-email": IT } });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401 antes de mirar si es de IT", async () => {
    const respuesta = await app.inject({ url: "/api/prestamos/vencidos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("Ver los préstamos vencidos (HU-SEG-01)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    // Solo se fija la fecha: «hoy» es el 2020-12-11 en Madrid, lejos en el pasado para que el test no caduque.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2020-12-11T10:00:00Z"));
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  const prestar = async (id: string, persona: string, devolucion: string) => {
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: { "x-email": IT }, payload: { persona, devolucion } });
    expect(respuesta.statusCode).toBe(201);
  };

  const vencidos = () => app.inject({ url: "/api/prestamos/vencidos", headers: { "x-email": IT } });

  it("criterio 1: ve primero el «Portátil 07» y después el «Monitor 03», cada uno con su persona y su devolución", async () => {
    const monitor = await altaDeEquipo("Monitor 03");
    const portatil = await altaDeEquipo("Portátil 07");
    await prestar(monitor, IT, "2020-12-01");
    await prestar(portatil, ANA, "2020-11-20");

    const respuesta = await vencidos();
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: portatil, nombre: "Portátil 07", persona: ANA, devolucion: "2020-11-20" },
      { id: monitor, nombre: "Monitor 03", persona: IT, devolucion: "2020-12-01" },
    ]);
  });

  it("criterio 2: el «Proyector 04» prestado en el mostrador con devolución 2020-12-05 aparece en la lista", async () => {
    const proyector = await altaDeEquipo("Proyector 04");
    await prestar(proyector, ANA, "2020-12-05");

    expect((await vencidos()).json()).toEqual([{ id: proyector, nombre: "Proyector 04", persona: ANA, devolucion: "2020-12-05" }]);
  });

  it("criterio 2: un equipo pedido, entregado y vencido también aparece", async () => {
    vi.setSystemTime(new Date("2020-10-01T10:00:00Z"));
    const portatil = await altaDeEquipo("Portátil 07");
    const solicitud = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, headers: { "x-email": ANA }, payload: { devolucion: "2020-11-20" } });
    expect(solicitud.statusCode).toBe(201);
    const entrega = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/entrega`, headers: { "x-email": IT } });
    expect(entrega.statusCode).toBe(200);
    vi.setSystemTime(new Date("2020-12-11T10:00:00Z"));

    expect((await vencidos()).json()).toEqual([{ id: portatil, nombre: "Portátil 07", persona: ANA, devolucion: "2020-11-20" }]);
  });

  it("criterio 3: el «Proyector 02» prestado hasta hoy no aparece", async () => {
    const proyector = await altaDeEquipo("Proyector 02");
    await prestar(proyector, ANA, "2020-12-11");

    expect((await vencidos()).json()).toEqual([]);
  });

  it("criterio 3: «hoy» es el día en Madrid: a las 23:30 UTC del 2020-12-10 ya es 2020-12-11 y la devolución del 2020-12-10 ha vencido", async () => {
    vi.setSystemTime(new Date("2020-12-10T23:30:00Z"));
    const ayer = await altaDeEquipo("Monitor 03");
    const hoy = await altaDeEquipo("Proyector 02");
    await prestar(ayer, ANA, "2020-12-10");
    await prestar(hoy, ANA, "2020-12-11");

    expect((await vencidos()).json()).toEqual([{ id: ayer, nombre: "Monitor 03", persona: ANA, devolucion: "2020-12-10" }]);
  });

  it("criterio 4: el «Portátil 05» reservado hasta el 2020-11-01 y aún no entregado no aparece", async () => {
    vi.setSystemTime(new Date("2020-10-01T10:00:00Z"));
    const portatil = await altaDeEquipo("Portátil 05");
    const solicitud = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, headers: { "x-email": ANA }, payload: { devolucion: "2020-11-01" } });
    expect(solicitud.statusCode).toBe(201);
    vi.setSystemTime(new Date("2020-12-11T10:00:00Z"));

    expect((await vencidos()).json()).toEqual([]);
  });

  it("un equipo prestado y ya devuelto no aparece", async () => {
    const monitor = await altaDeEquipo("Monitor 03");
    await prestar(monitor, ANA, "2020-12-01");
    const devolucion = await app.inject({ method: "POST", url: `/api/equipos/${monitor}/devolucion`, headers: { "x-email": IT } });
    expect(devolucion.statusCode).toBe(200);

    expect((await vencidos()).json()).toEqual([]);
  });
});

describe("Entregar un equipo reservado (HU-IT-02)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  const entregar = (id: string, email: string | null = IT) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: email ? { "x-email": email } : {} });

  it("criterio 1: el «Portátil 07» reservado por ana.perez@empresa.com hasta el 2099-11-20 queda prestado a ella con la misma devolución", async () => {
    const id = await altaDeEquipo("Portátil 07");
    const solicitud = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: { "x-email": ANA },
      payload: { devolucion: "2099-11-20" },
    });
    expect(solicitud.statusCode).toBe(201);

    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" });

    const lista = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(lista.json()).toEqual([{ id, nombre: "Portátil 07", estado: "prestado", persona: ANA, devolucion: "2099-11-20" }]);
    expect(await almacen.listar<EntradaHistorial>(HISTORIAL)).toEqual([
      { id: expect.any(String) as string, idEquipo: id, persona: ANA, devolucion: "2099-11-20", estado: "prestado", creada: expect.any(String) as string },
    ]);
  });

  it("criterio 2: el «Portátil 07» disponible responde 409 «El equipo no está reservado» y sigue disponible", async () => {
    const id = await altaDeEquipo("Portátil 07");
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await almacen.obtener(SITUACIONES, id)).toBeUndefined();
  });

  it("un equipo ya prestado responde 409 «El equipo no está reservado»", async () => {
    const id = await altaDeEquipo("Portátil 07");
    await almacen.guardar(SITUACIONES, id, { id, estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("de dos entregas a la vez del mismo equipo reservado, una recibe 200 y la otra 409", async () => {
    const id = await altaDeEquipo("Portátil 07");
    await almacen.guardar(SITUACIONES, id, { id, estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    const respuestas = await Promise.all([entregar(id), entregar(id)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const id = await altaDeEquipo("Portátil 07");
    await almacen.guardar(SITUACIONES, id, { id, estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await entregar(id, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(SITUACIONES, id)).toMatchObject({ estado: "reservado" });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await entregar("no-existe", null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("Prestar un equipo en el mostrador (HU-IT-03)", () => {
  const LUIS = "luis.gomez@empresa.com";
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  const prestar = (id: string, payload: Record<string, unknown>, email: string | null = IT) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: email ? { "x-email": email } : {}, payload });

  it("criterio 1: el «Monitor 03» disponible queda prestado a ana.perez@empresa.com con devolución 2099-11-20", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const respuesta = await prestar(id, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "prestado", persona: ANA, devolucion: "2099-11-20" });

    const lista = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(lista.json()).toEqual([{ id, nombre: "Monitor 03", estado: "prestado", persona: ANA, devolucion: "2099-11-20" }]);
    expect(await almacen.listar<EntradaHistorial>(HISTORIAL)).toEqual([
      { id: expect.any(String) as string, idEquipo: id, persona: ANA, devolucion: "2099-11-20", estado: "prestado", creada: expect.any(String) as string },
    ]);
  });

  it("criterio 2: una devolución anterior a hoy vale, y el préstamo ya sale entre los vencidos", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const respuesta = await prestar(id, { persona: ANA, devolucion: "2020-12-01" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "prestado", persona: ANA, devolucion: "2020-12-01" });
    expect(await listarVencidos(almacen, "2020-12-11")).toEqual([{ id, nombre: "Monitor 03", persona: ANA, devolucion: "2020-12-01" }]);
  });

  it.each([
    [{ persona: ANA, devolucion: "2026-02-30" }, "La fecha de devolución no es válida"],
    [{ persona: ANA, devolucion: "20/11/2099" }, "La fecha de devolución no es válida"],
    [{ persona: ANA, devolucion: 20991120 }, "La fecha de devolución no es válida"],
    [{ devolucion: "2099-11-20" }, "Faltan la persona o la fecha de devolución"],
    [{ persona: "  ", devolucion: "2099-11-20" }, "Faltan la persona o la fecha de devolución"],
    [{ persona: ANA }, "Faltan la persona o la fecha de devolución"],
    [{ persona: ANA, devolucion: "" }, "Faltan la persona o la fecha de devolución"],
    [{}, "Faltan la persona o la fecha de devolución"],
  ])("criterios 3 y 6: el préstamo con %j responde 400 «%s» y el equipo sigue disponible", async (payload, mensaje) => {
    const id = await altaDeEquipo("Monitor 03");
    const respuesta = await prestar(id, payload);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: mensaje });
    expect(await almacen.obtener(SITUACIONES, id)).toBeUndefined();
  });

  it("criterio 4: de una solicitud y un préstamo a la vez del mismo equipo, uno sale bien y el otro recibe 409", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const respuestas = await Promise.all([
      app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: { "x-email": LUIS }, payload: { devolucion: "2099-11-20" } }),
      prestar(id, { persona: ANA, devolucion: "2099-11-20" }),
    ]);
    const codigos = respuestas.map((r) => r.statusCode);
    expect(codigos.filter((c) => c === 201)).toHaveLength(1);
    expect(codigos.filter((c) => c === 409)).toHaveLength(1);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar<EntradaHistorial>(HISTORIAL)).toHaveLength(1);
  });

  it("de dos préstamos a la vez del mismo equipo, uno recibe 201 y el otro 409", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const respuestas = await Promise.all([prestar(id, { persona: ANA, devolucion: "2099-11-20" }), prestar(id, { persona: LUIS, devolucion: "2099-11-20" })]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
  });

  it("criterio 5: el «Monitor 03» reservado por luis.gomez@empresa.com responde 409 «El equipo no está disponible» y sigue reservado", async () => {
    const id = await altaDeEquipo("Monitor 03");
    await almacen.guardar(SITUACIONES, id, { id, estado: "reservado", persona: LUIS, devolucion: "2099-11-20" });
    const respuesta = await prestar(id, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener(SITUACIONES, id)).toMatchObject({ estado: "reservado", persona: LUIS });
  });

  it("un equipo ya prestado responde 409 «El equipo no está disponible»", async () => {
    const id = await altaDeEquipo("Monitor 03");
    await almacen.guardar(SITUACIONES, id, { id, estado: "prestado", persona: LUIS, devolucion: "2099-11-20" });
    const respuesta = await prestar(id, { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", { persona: ANA, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const respuesta = await prestar(id, { persona: ANA, devolucion: "2099-11-20" }, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(SITUACIONES, id)).toBeUndefined();
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await prestar("no-existe", { persona: ANA, devolucion: "2099-11-20" }, null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("Apuntar la devolución de un equipo (HU-IT-04)", () => {
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  const devolver = (id: string, email: string | null = IT) =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: email ? { "x-email": email } : {} });

  it("criterio 1: el «Monitor 03» prestado a ana.perez@empresa.com recibe 200 y queda disponible sin persona ni fecha de devolución", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const prestamo = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/prestamo`,
      headers: { "x-email": IT },
      payload: { persona: ANA, devolucion: "2099-11-20" },
    });
    expect(prestamo.statusCode).toBe(201);

    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "disponible" });

    const lista = await app.inject({ url: "/api/equipos", headers: { "x-email": ANA } });
    expect(lista.json()).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
    expect(await almacen.listar<EntradaHistorial>(HISTORIAL)).toEqual([
      { id: expect.any(String) as string, idEquipo: id, persona: ANA, devolucion: "2099-11-20", estado: "devuelto", creada: expect.any(String) as string },
    ]);
  });

  it("tras la devolución el equipo se puede volver a pedir", async () => {
    const id = await altaDeEquipo("Monitor 03");
    await almacen.guardar(SITUACIONES, id, { id, estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    expect((await devolver(id)).statusCode).toBe(200);
    const solicitud = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: { "x-email": ANA },
      payload: { devolucion: "2099-11-20" },
    });
    expect(solicitud.statusCode).toBe(201);
  });

  it("criterio 2: el «Monitor 03» reservado y aún no entregado recibe 409 «El equipo no está prestado» y sigue reservado", async () => {
    const id = await altaDeEquipo("Monitor 03");
    await almacen.guardar(SITUACIONES, id, { id, estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect(await almacen.obtener(SITUACIONES, id)).toMatchObject({ estado: "reservado", persona: ANA });
  });

  it("un equipo disponible recibe 409 «El equipo no está prestado»", async () => {
    const id = await altaDeEquipo("Monitor 03");
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("de dos devoluciones a la vez del mismo equipo, una recibe 200 y la otra 409", async () => {
    const id = await altaDeEquipo("Monitor 03");
    await almacen.guardar(SITUACIONES, id, { id, estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    const respuestas = await Promise.all([devolver(id), devolver(id)]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
  });

  it("un equipo que no existe responde 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const id = await altaDeEquipo("Monitor 03");
    await almacen.guardar(SITUACIONES, id, { id, estado: "prestado", persona: ANA, devolucion: "2099-11-20" });
    const respuesta = await devolver(id, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(SITUACIONES, id)).toMatchObject({ estado: "prestado" });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await devolver("no-existe", null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("Consultar el historial de un equipo (HU-SEG-02)", () => {
  const LUIS = "luis.gomez@empresa.com";
  let app: FastifyInstance;
  let almacen: Almacen;

  beforeEach(async () => {
    vi.stubEnv("CORREOS_IT", IT);
    // Solo se fija la fecha, para que cada préstamo se abra en un instante distinto y lejano en el pasado.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2020-11-01T10:00:00Z"));
    almacen = almacenEnMemoria();
    app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      const email = request.headers["x-email"];
      request.persona = typeof email === "string" ? { email, nombre: email } : null;
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    await app.close();
  });

  const altaDeEquipo = async (nombre: string): Promise<string> => {
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": IT }, payload: { nombre } });
    expect(respuesta.statusCode).toBe(201);
    return respuesta.json<{ id: string }>().id;
  };

  const historial = (id: string, email: string | null = IT) =>
    app.inject({ url: `/api/equipos/${id}/historial`, headers: email ? { "x-email": email } : {} });

  it("criterio 1: el «Portátil 07» prestado y devuelto por luis.gomez@empresa.com y después reservado por ana.perez@empresa.com da primero la reserva y después el préstamo devuelto", async () => {
    const portatil = await altaDeEquipo("Portátil 07");
    const prestamo = await app.inject({
      method: "POST",
      url: `/api/equipos/${portatil}/prestamo`,
      headers: { "x-email": IT },
      payload: { persona: LUIS, devolucion: "2020-11-20" },
    });
    expect(prestamo.statusCode).toBe(201);
    vi.setSystemTime(new Date("2020-11-19T10:00:00Z"));
    expect((await app.inject({ method: "POST", url: `/api/equipos/${portatil}/devolucion`, headers: { "x-email": IT } })).statusCode).toBe(200);
    vi.setSystemTime(new Date("2020-11-25T10:00:00Z"));
    const solicitud = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, headers: { "x-email": ANA }, payload: { devolucion: "2099-11-20" } });
    expect(solicitud.statusCode).toBe(201);

    const respuesta = await historial(portatil);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: ANA, devolucion: "2099-11-20", estado: "reservado" },
      { persona: LUIS, devolucion: "2020-11-20", estado: "devuelto" },
    ]);
  });

  it("solo da los préstamos de ese equipo, y un equipo sin préstamos tiene el historial vacío", async () => {
    const portatil = await altaDeEquipo("Portátil 07");
    const monitor = await altaDeEquipo("Monitor 03");
    await app.inject({ method: "POST", url: `/api/equipos/${monitor}/prestamo`, headers: { "x-email": IT }, payload: { persona: LUIS, devolucion: "2099-11-20" } });

    expect((await historial(portatil)).json()).toEqual([]);
    expect((await historial(monitor)).json()).toEqual([{ persona: LUIS, devolucion: "2099-11-20", estado: "prestado" }]);
  });

  it("criterio 2: el historial de no-existe responde 404 con {\"error\": \"No existe el equipo\"}", async () => {
    const respuesta = await historial("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("un empleado que no está en CORREOS_IT recibe 403 «Solo IT puede hacer esto.»", async () => {
    const portatil = await altaDeEquipo("Portátil 07");
    const respuesta = await historial(portatil, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin sesión responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await historial("no-existe", null);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("listarHistorial", () => {
  it("ordena las entradas del más reciente al más antiguo y no da el id ni el equipo", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = { email: IT, nombre: "IT" };
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    const id = (await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre: "Portátil 07" } })).json<{ id: string }>().id;
    await app.close();
    vi.unstubAllEnvs();

    const entradas: EntradaHistorial[] = [
      { id: "h1", idEquipo: id, persona: "a@empresa.com", devolucion: "2020-01-10", estado: "devuelto", creada: "2020-01-01T10:00:00.000Z" },
      { id: "h3", idEquipo: id, persona: "c@empresa.com", devolucion: "2020-03-10", estado: "prestado", creada: "2020-03-01T10:00:00.000Z" },
      { id: "h2", idEquipo: id, persona: "b@empresa.com", devolucion: "2020-02-10", estado: "devuelto", creada: "2020-02-01T10:00:00.000Z" },
      { id: "h4", idEquipo: "otro", persona: "d@empresa.com", devolucion: "2020-04-10", estado: "reservado", creada: "2020-04-01T10:00:00.000Z" },
    ];
    for (const entrada of entradas) await almacen.guardar(HISTORIAL, entrada.id, entrada);

    expect(await listarHistorial(almacen, id)).toEqual([
      { persona: "c@empresa.com", devolucion: "2020-03-10", estado: "prestado" },
      { persona: "b@empresa.com", devolucion: "2020-02-10", estado: "devuelto" },
      { persona: "a@empresa.com", devolucion: "2020-01-10", estado: "devuelto" },
    ]);
    await expect(listarHistorial(almacen, "no-existe")).rejects.toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("esCuentaDeIt", () => {
  it("compara los correos de CORREOS_IT sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIt("IT@Empresa.com", "it@empresa.com,inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIt("inventario@empresa.com", "it@empresa.com, Inventario@Empresa.com ")).toBe(true);
    expect(esCuentaDeIt(ANA, "it@empresa.com,inventario@empresa.com")).toBe(false);
    expect(esCuentaDeIt("", "it@empresa.com,")).toBe(false);
    expect(esCuentaDeIt(IT, undefined)).toBe(false);
  });
});

describe("hoyEnMadrid", () => {
  it("da el día en Madrid, no el de UTC", () => {
    expect(hoyEnMadrid(new Date("2020-11-20T23:30:00Z"))).toBe("2020-11-21");
    expect(hoyEnMadrid(new Date("2020-11-20T12:00:00Z"))).toBe("2020-11-20");
  });
});

describe("listarVencidos", () => {
  it("da los prestados con devolución anterior a hoy, del más antiguo al más reciente", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = { email: IT, nombre: "IT" };
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    const alta = async (nombre: string) =>
      (await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre } })).json<{ id: string }>().id;
    const monitor = await alta("Monitor 03");
    const portatil = await alta("Portátil 07");
    const proyector = await alta("Proyector 02");
    const reservado = await alta("Portátil 05");
    await app.close();
    vi.unstubAllEnvs();

    await almacen.guardar(SITUACIONES, monitor, { id: monitor, estado: "prestado", persona: IT, devolucion: "2020-12-01" });
    await almacen.guardar(SITUACIONES, portatil, { id: portatil, estado: "prestado", persona: ANA, devolucion: "2020-11-20" });
    await almacen.guardar(SITUACIONES, proyector, { id: proyector, estado: "prestado", persona: ANA, devolucion: "2020-12-11" });
    await almacen.guardar(SITUACIONES, reservado, { id: reservado, estado: "reservado", persona: ANA, devolucion: "2020-11-01" });

    expect(await listarVencidos(almacen, "2020-12-11")).toEqual([
      { id: portatil, nombre: "Portátil 07", persona: ANA, devolucion: "2020-11-20" },
      { id: monitor, nombre: "Monitor 03", persona: IT, devolucion: "2020-12-01" },
    ]);
  });
});

describe("listarEquiposConEstado", () => {
  it("da cada equipo por nombre con su estado, y persona y devolución solo si está reservado o prestado", async () => {
    vi.stubEnv("CORREOS_IT", IT);
    const almacen = almacenEnMemoria();
    const app = Fastify();
    app.decorateRequest("persona", null);
    app.addHook("onRequest", (request, _reply, hecho) => {
      request.persona = { email: IT, nombre: "IT" };
      hecho();
    });
    await app.register(rutasDeEquipos, { almacen });
    const alta = async (nombre: string) =>
      (await app.inject({ method: "POST", url: "/api/equipos", payload: { nombre } })).json<{ id: string }>().id;
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    const camara = await alta("Cámara 01");
    const tableta = await alta("Tableta 02");
    await app.close();
    vi.unstubAllEnvs();

    await almacen.guardar(SITUACIONES, portatil, { id: portatil, estado: "reservado", persona: ANA, devolucion: "2099-11-20" });
    await almacen.guardar(SITUACIONES, monitor, { id: monitor, estado: "prestado", persona: IT, devolucion: "2020-11-20" });
    await almacen.guardar(SITUACIONES, tableta, { id: tableta, estado: "disponible" });

    expect(await listarEquiposConEstado(almacen)).toEqual([
      { id: camara, nombre: "Cámara 01", estado: "disponible" },
      { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: IT, devolucion: "2020-11-20" },
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: ANA, devolucion: "2099-11-20" },
      { id: tableta, nombre: "Tableta 02", estado: "disponible" },
    ]);
  });
});
