import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import {
  ESTADOS,
  PRESTAMOS,
  devolverEquipo,
  entregarEquipo,
  equiposConEstado,
  esCuentaDeIt,
  esFechaReal,
  hoyEnMadrid,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  solicitarEquipo,
  type EstadoEquipo,
  type Prestamo,
} from "./prestamos.js";
import { rutas } from "./index.js";

/** Lo que Google diría de cada token: para qué cliente OAuth se emitió, el correo y si está verificado. */
const { CLIENTE, TOKENS } = vi.hoisted(() => {
  const cliente = "cliente-de-la-aplicacion.apps.googleusercontent.com";
  const tokens: Record<string, { aud: string; email: string; email_verified: boolean; name: string }> = {
    "token-ana": { aud: cliente, email: "ana.perez@empresa.com", email_verified: true, name: "Ana Pérez" },
    "token-it": { aud: cliente, email: "tecnico@empresa.com", email_verified: true, name: "Técnico" },
    "token-otro-cliente": { aud: "otro-cliente.apps.googleusercontent.com", email: "ana.perez@empresa.com", email_verified: true, name: "Ana Pérez" },
    "token-sin-verificar": { aud: cliente, email: "ana.perez@empresa.com", email_verified: false, name: "Ana Pérez" },
  };
  return { CLIENTE: cliente, TOKENS: tokens };
});

// La biblioteca de Google, sin red: rechaza un token desconocido o emitido para otro cliente, como verifyIdToken.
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

function pedir(url: string, token?: string) {
  return app.inject({ method: "GET", url, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

async function darDeAlta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: "Bearer token-it" }, payload: { nombre } });
  expect(respuesta.statusCode).toBe(201);
  return respuesta.json<{ id: string }>().id;
}

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "tecnico@empresa.com");
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: CLIENTE, verificarToken: verificadorGoogle(CLIENTE), almacen, contextos: [rutasDeEquipos, rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("entrar con la cuenta de Google de la empresa (HU-ACC-01)", () => {
  it("ana.perez@empresa.com, con el correo verificado, ve la lista de equipos y entra a su nombre", async () => {
    await darDeAlta("Portátil 07");
    const equipos = await pedir("/api/equipos", "token-ana");
    expect(equipos.statusCode).toBe(200);
    expect(equipos.json()).toEqual([{ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" }]);
    const yo = await pedir("/api/yo", "token-ana");
    expect(yo.json()).toEqual({ email: "ana.perez@empresa.com", nombre: "Ana Pérez" });
  });

  it("GET /api/equipos sin token responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("GET /api/equipos con un token de Google emitido para otro cliente OAuth responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos", "token-otro-cliente");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("GET /api/equipos con un token del cliente de la aplicación y el correo sin verificar responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos", "token-sin-verificar");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("con un token que Google no reconoce responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/equipos", "token-inventado");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("ver los equipos y su estado (HU-ACC-02)", () => {
  it("un empleado recibe 200 con el «Portátil 07» disponible sin persona ni devolución y el «Proyector 02» prestado a luis.gomez@empresa.com hasta el 2099-11-20", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    const prestado: EstadoEquipo = { idEquipo: proyector, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, proyector, prestado);
    const respuesta = await pedir("/api/equipos", "token-ana");
    expect(respuesta.statusCode).toBe(200);
    const equipos = respuesta.json<Record<string, string>[]>();
    expect(equipos).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
    expect(equipos[0]).not.toHaveProperty("persona");
    expect(equipos[0]).not.toHaveProperty("devolucion");
  });

  it("sin ningún equipo dado de alta, un empleado recibe 200 con una lista vacía", async () => {
    const respuesta = await pedir("/api/equipos", "token-ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });
});

describe("pedir un equipo libre (HU-SOL-01)", () => {
  function solicitar(id: string, token: string, payload?: object) {
    return app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: { authorization: `Bearer ${token}` },
      ...(payload ? { payload } : {}),
    });
  }

  it("ana.perez@empresa.com pide el «Portátil 07» disponible con devolución 2099-11-20 y recibe 201 con el equipo reservado a su nombre", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(portatil, "token-ana", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: portatil, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const equipos = await pedir("/api/equipos", "token-ana");
    expect(equipos.json()).toEqual([{ id: portatil, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }]);
    const prestamos = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(prestamos).toEqual([
      { id: expect.any(String) as string, idEquipo: portatil, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado", inicio: expect.any(String) as string },
    ]);
  });

  it("con el «Portátil 07» reservado a luis.gomez@empresa.com, ana.perez@empresa.com recibe 409 «El equipo no está disponible»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const reservado: EstadoEquipo = { idEquipo: portatil, estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, portatil, reservado);
    const respuesta = await solicitar(portatil, "token-ana", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener(ESTADOS, portatil)).toEqual(reservado);
  });

  it("de dos solicitudes a la vez sobre el «Portátil 07» disponible, una recibe 201 y la otra 409 «El equipo no está disponible», y queda reservado a una sola persona", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuestas = await Promise.all([
      solicitar(portatil, "token-ana", { devolucion: "2099-11-20" }),
      solicitar(portatil, "token-it", { devolucion: "2099-11-21" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    const rechazada = respuestas.find((r) => r.statusCode === 409);
    expect(rechazada?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>();
    const estado = await almacen.obtener<EstadoEquipo>(ESTADOS, portatil);
    expect(estado?.persona).toBe(ganadora?.persona);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("con {\"devolucion\": \"2026-02-30\"} recibe 400 «La fecha de devolución no es válida»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(portatil, "token-ana", { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await almacen.obtener(ESTADOS, portatil)).toBeUndefined();
  });

  it("con una fecha de devolución que no es AAAA-MM-DD recibe 400 «La fecha de devolución no es válida»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    for (const devolucion of ["20/11/2099", "2099-1-20", 20991120]) {
      const respuesta = await solicitar(portatil, "token-ana", { devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
  });

  it("con una fecha de devolución que ya ha pasado recibe 400 «La fecha de devolución ya ha pasado»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await solicitar(portatil, "token-ana", { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect(await almacen.obtener(ESTADOS, portatil)).toBeUndefined();
  });

  it("sin el campo devolucion recibe 400 «Falta la fecha de devolución»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    for (const payload of [{}, { devolucion: "" }, undefined]) {
      const respuesta = await solicitar(portatil, "token-ana", payload);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
    }
  });

  it("sin ningún equipo con el id solicitado recibe 404 «No existe el equipo»", async () => {
    const respuesta = await solicitar("no-existe", "token-ana", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(ESTADOS)).toEqual([]);
  });

  it("sin token responde 401 «Inicia sesión con Google.»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/solicitud`, payload: { devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("entregar un equipo reservado (HU-PRE-02)", () => {
  function entregar(id: string, token: string) {
    return app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: { authorization: `Bearer ${token}` } });
  }

  async function reservarAAna(): Promise<string> {
    const portatil = await darDeAlta("Portátil 07");
    const reserva = await app.inject({
      method: "POST",
      url: `/api/equipos/${portatil}/solicitud`,
      headers: { authorization: "Bearer token-ana" },
      payload: { devolucion: "2099-11-20" },
    });
    expect(reserva.statusCode).toBe(201);
    return portatil;
  }

  it("con el «Portátil 07» reservado a ana.perez@empresa.com hasta el 2099-11-20, IT lo entrega y recibe 200 con el equipo prestado a ella hasta esa fecha", async () => {
    const portatil = await reservarAAna();
    const respuesta = await entregar(portatil, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id: portatil, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const equipos = await pedir("/api/equipos", "token-ana");
    expect(equipos.json()).toEqual([{ id: portatil, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }]);
    const prestamos = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ idEquipo: portatil, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" });
  });

  it("con el «Portátil 07» disponible, IT recibe 409 «El equipo no está reservado»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await entregar(portatil, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await almacen.obtener(ESTADOS, portatil)).toBeUndefined();
  });

  it("con el «Portátil 07» ya prestado, IT recibe 409 «El equipo no está reservado»", async () => {
    const portatil = await reservarAAna();
    expect((await entregar(portatil, "token-it")).statusCode).toBe(200);
    const respuesta = await entregar(portatil, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("sin ningún equipo con el id indicado, IT recibe 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(ESTADOS)).toEqual([]);
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const portatil = await reservarAAna();
    const respuesta = await entregar(portatil, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener<EstadoEquipo>(ESTADOS, portatil)).toMatchObject({ estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await almacen.listar<Prestamo>(PRESTAMOS))[0]?.estado).toBe("reservado");
  });

  it("reconoce la cuenta de IT sin distinguir mayúsculas en CORREOS_IT", async () => {
    vi.stubEnv("CORREOS_IT", "otra@empresa.com, TECNICO@Empresa.com");
    const portatil = await reservarAAna();
    expect((await entregar(portatil, "token-it")).statusCode).toBe(200);
  });

  it("sin token responde 401 «Inicia sesión con Google.»", async () => {
    const portatil = await reservarAAna();
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/entrega` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("prestar un equipo en el mostrador (HU-PRE-03)", () => {
  function prestar(id: string, token: string, payload?: object) {
    return app.inject({
      method: "POST",
      url: `/api/equipos/${id}/prestamo`,
      headers: { authorization: `Bearer ${token}` },
      ...(payload ? { payload } : {}),
    });
  }

  it("con el «Monitor 03» disponible, IT lo presta a ana.perez@empresa.com hasta el 2099-11-20 y recibe 201 con el equipo prestado a ella", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const respuesta = await prestar(monitor, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: monitor, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const equipos = await pedir("/api/equipos", "token-ana");
    expect(equipos.json()).toEqual([{ id: monitor, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }]);
    const prestamos = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(prestamos).toEqual([
      { id: expect.any(String) as string, idEquipo: monitor, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado", inicio: expect.any(String) as string },
    ]);
  });

  it("acepta una fecha de devolución ya pasada y el préstamo queda prestado con esa fecha, ya vencido", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const respuesta = await prestar(monitor, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect(respuesta.statusCode).toBe(201);
    const estado = await almacen.obtener<EstadoEquipo>(ESTADOS, monitor);
    expect(estado).toMatchObject({ estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect((estado?.devolucion ?? "") < hoyEnMadrid(new Date())).toBe(true);
  });

  it("con hoy 2026-12-09 en Madrid presta con devolución 2026-12-01, anterior a hoy", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const resultado = await prestarEquipo(almacen, monitor, { persona: "ana.perez@empresa.com", devolucion: "2026-12-01" }, new Date("2026-12-08T23:30:00Z"));
    expect(resultado).toEqual({
      tipo: "prestado",
      equipo: { id: monitor, nombre: "Monitor 03", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-01" },
    });
  });

  it("con el «Monitor 03» reservado a luis.gomez@empresa.com, IT recibe 409 «El equipo no está disponible»", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const reservado: EstadoEquipo = { idEquipo: monitor, estado: "reservado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, monitor, reservado);
    const respuesta = await prestar(monitor, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener(ESTADOS, monitor)).toEqual(reservado);
  });

  it("de una solicitud y un préstamo a la vez sobre el «Monitor 03» disponible, uno sale bien y el otro recibe 409 «El equipo no está disponible»", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const respuestas = await Promise.all([
      app.inject({ method: "POST", url: `/api/equipos/${monitor}/solicitud`, headers: { authorization: "Bearer token-ana" }, payload: { devolucion: "2099-11-20" } }),
      prestar(monitor, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-21" }),
    ]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string; estado: string }>();
    const estado = await almacen.obtener<EstadoEquipo>(ESTADOS, monitor);
    expect(estado?.persona).toBe(ganadora?.persona);
    expect(estado?.estado).toBe(ganadora?.estado);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(1);
  });

  it("sin persona recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const monitor = await darDeAlta("Monitor 03");
    for (const payload of [{ devolucion: "2099-11-20" }, { persona: "", devolucion: "2099-11-20" }, { persona: "ana.perez@empresa.com" }, {}, undefined]) {
      const respuesta = await prestar(monitor, "token-it", payload);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    }
    expect(await almacen.obtener(ESTADOS, monitor)).toBeUndefined();
  });

  it("con {\"devolucion\": \"2026-02-30\"} recibe 400 «La fecha de devolución no es válida»", async () => {
    const monitor = await darDeAlta("Monitor 03");
    for (const devolucion of ["2026-02-30", "20/11/2099", 20991120]) {
      const respuesta = await prestar(monitor, "token-it", { persona: "ana.perez@empresa.com", devolucion });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    }
    expect(await almacen.obtener(ESTADOS, monitor)).toBeUndefined();
  });

  it("sin ningún equipo con el id indicado, IT recibe 404 «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", "token-it", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
    expect(await almacen.listar(ESTADOS)).toEqual([]);
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const respuesta = await prestar(monitor, "token-ana", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener(ESTADOS, monitor)).toBeUndefined();
    expect(await almacen.listar(PRESTAMOS)).toEqual([]);
  });

  it("sin token responde 401 «Inicia sesión con Google.»", async () => {
    const monitor = await darDeAlta("Monitor 03");
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${monitor}/prestamo`, payload: { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" } });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("apuntar la devolución de un equipo (HU-PRE-04)", () => {
  function devolver(id: string, token: string) {
    return app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: { authorization: `Bearer ${token}` } });
  }

  async function prestarAAna(): Promise<string> {
    const portatil = await darDeAlta("Portátil 07");
    const prestamo = await app.inject({
      method: "POST",
      url: `/api/equipos/${portatil}/prestamo`,
      headers: { authorization: "Bearer token-it" },
      payload: { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    });
    expect(prestamo.statusCode).toBe(201);
    return portatil;
  }

  it("con el «Portátil 07» prestado a ana.perez@empresa.com, IT apunta la devolución y recibe 200 con el equipo disponible, sin persona ni devolución", async () => {
    const portatil = await prestarAAna();
    const respuesta = await devolver(portatil, "token-it");
    expect(respuesta.statusCode).toBe(200);
    const equipo = respuesta.json<Record<string, string>>();
    expect(equipo).toEqual({ id: portatil, nombre: "Portátil 07", estado: "disponible" });
    expect(equipo).not.toHaveProperty("persona");
    expect(equipo).not.toHaveProperty("devolucion");
    const equipos = await pedir("/api/equipos", "token-ana");
    expect(equipos.json()).toEqual([{ id: portatil, nombre: "Portátil 07", estado: "disponible" }]);
    expect(await almacen.obtener(ESTADOS, portatil)).toBeUndefined();
    const prestamos = await almacen.listar<Prestamo>(PRESTAMOS);
    expect(prestamos).toHaveLength(1);
    expect(prestamos[0]).toMatchObject({ idEquipo: portatil, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" });
  });

  it("después de la devolución, el equipo se puede volver a pedir", async () => {
    const portatil = await prestarAAna();
    expect((await devolver(portatil, "token-it")).statusCode).toBe(200);
    const solicitud = await app.inject({
      method: "POST",
      url: `/api/equipos/${portatil}/solicitud`,
      headers: { authorization: "Bearer token-ana" },
      payload: { devolucion: "2099-12-01" },
    });
    expect(solicitud.statusCode).toBe(201);
    expect(await almacen.listar(PRESTAMOS)).toHaveLength(2);
  });

  it("con el «Portátil 07» reservado y aún no entregado, IT recibe 409 «El equipo no está prestado»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const reserva = await app.inject({
      method: "POST",
      url: `/api/equipos/${portatil}/solicitud`,
      headers: { authorization: "Bearer token-ana" },
      payload: { devolucion: "2099-11-20" },
    });
    expect(reserva.statusCode).toBe(201);
    const respuesta = await devolver(portatil, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect(await almacen.obtener<EstadoEquipo>(ESTADOS, portatil)).toMatchObject({ estado: "reservado", persona: "ana.perez@empresa.com" });
    expect((await almacen.listar<Prestamo>(PRESTAMOS))[0]?.estado).toBe("reservado");
  });

  it("con el «Portátil 07» disponible, IT recibe 409 «El equipo no está prestado»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await devolver(portatil, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("sin ningún equipo con el id indicado, IT recibe 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const portatil = await prestarAAna();
    const respuesta = await devolver(portatil, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await almacen.obtener<EstadoEquipo>(ESTADOS, portatil)).toMatchObject({ estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await almacen.listar<Prestamo>(PRESTAMOS))[0]?.estado).toBe("prestado");
  });

  it("de dos devoluciones a la vez, una recibe 200 y la otra 409 «El equipo no está prestado»", async () => {
    const portatil = await prestarAAna();
    const respuestas = await Promise.all([devolver(portatil, "token-it"), devolver(portatil, "token-it")]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("sin token responde 401 «Inicia sesión con Google.»", async () => {
    const portatil = await prestarAAna();
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${portatil}/devolucion` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("ver los préstamos vencidos (HU-SEG-01)", () => {
  // 2026-12-09 en Madrid: a las 23:30 UTC del día 8 ya es día 9 en Madrid (UTC+1 en invierno).
  const HOY_EN_MADRID = new Date("2026-12-08T23:30:00Z");

  async function prestarHasta(nombre: string, persona: string, devolucion: string): Promise<string> {
    const id = await darDeAlta(nombre);
    const estado: EstadoEquipo = { idEquipo: id, estado: "prestado", persona, devolucion, idPrestamo: `p-${id}` };
    await almacen.guardar(ESTADOS, id, estado);
    return id;
  }

  it("con hoy 2026-12-09 en Madrid da el «Monitor 03» y después el «Portátil 07», con id, nombre, persona y devolución, y sin el «Proyector 02»", async () => {
    const portatil = await prestarHasta("Portátil 07", "ana.perez@empresa.com", "2026-12-01");
    const monitor = await prestarHasta("Monitor 03", "luis.gomez@empresa.com", "2026-11-20");
    await prestarHasta("Proyector 02", "ana.perez@empresa.com", "2099-11-20");
    expect(await listarVencidos(almacen, HOY_EN_MADRID)).toEqual([
      { id: monitor, nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2026-11-20" },
      { id: portatil, nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2026-12-01" },
    ]);
  });

  it("con hoy 2026-12-09 en Madrid, el «Portátil 07» prestado hasta el 2026-12-09 no aparece en la lista", async () => {
    await prestarHasta("Portátil 07", "ana.perez@empresa.com", "2026-12-09");
    expect(await listarVencidos(almacen, HOY_EN_MADRID)).toEqual([]);
  });

  it("un equipo solo reservado con la fecha pasada no es un préstamo vencido", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const reservado: EstadoEquipo = { idEquipo: portatil, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2020-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, portatil, reservado);
    expect(await listarVencidos(almacen, HOY_EN_MADRID)).toEqual([]);
  });

  it("un técnico de IT consulta GET /api/prestamos/vencidos y recibe 200 con los vencidos del más antiguo al más reciente, sin los que vencen en 2099", async () => {
    const portatil = await prestarHasta("Portátil 07", "ana.perez@empresa.com", "2020-12-01");
    const monitor = await prestarHasta("Monitor 03", "luis.gomez@empresa.com", "2020-11-20");
    await prestarHasta("Proyector 02", "ana.perez@empresa.com", "2099-11-20");
    const respuesta = await pedir("/api/prestamos/vencidos", "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: monitor, nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" },
      { id: portatil, nombre: "Portátil 07", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
    ]);
  });

  it("un préstamo de hoy en Madrid no aparece en GET /api/prestamos/vencidos", async () => {
    await prestarHasta("Portátil 07", "ana.perez@empresa.com", hoyEnMadrid(new Date()));
    const respuesta = await pedir("/api/prestamos/vencidos", "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.»", async () => {
    await prestarHasta("Portátil 07", "ana.perez@empresa.com", "2020-12-01");
    const respuesta = await pedir("/api/prestamos/vencidos", "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin token responde 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await pedir("/api/prestamos/vencidos");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("consultar el historial de un equipo (HU-SEG-02)", () => {
  // Relojes fijos para que el orden por inicio no dependa de cuándo corre el test.
  const ANTES = new Date("2020-11-01T10:00:00Z");
  const DESPUES = new Date("2020-11-25T10:00:00Z");

  /** El «Portátil 07» prestado y devuelto por luis.gomez@empresa.com y después reservado por ana.perez@empresa.com. */
  async function portatilConHistorial(): Promise<string> {
    const portatil = await darDeAlta("Portátil 07");
    expect((await prestarEquipo(almacen, portatil, { persona: "luis.gomez@empresa.com", devolucion: "2026-11-20" }, ANTES)).tipo).toBe("prestado");
    expect((await devolverEquipo(almacen, portatil)).tipo).toBe("disponible");
    expect((await solicitarEquipo(almacen, portatil, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, DESPUES)).tipo).toBe("reservado");
    return portatil;
  }

  it("un técnico de IT consulta GET /api/equipos/{id}/historial y recibe 200 con primero la reserva de ana.perez@empresa.com y después el préstamo devuelto de luis.gomez@empresa.com", async () => {
    const portatil = await portatilConHistorial();
    const respuesta = await pedir(`/api/equipos/${portatil}/historial`, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2026-11-20", estado: "devuelto" },
    ]);
  });

  it("da los préstamos del más reciente al más antiguo aunque se guarden en otro orden, y solo los del equipo", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const monitor = await darDeAlta("Monitor 03");
    const prestamos: Prestamo[] = [
      { id: "p-1", idEquipo: portatil, persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto", inicio: "2020-11-01T10:00:00.000Z" },
      { id: "p-3", idEquipo: portatil, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado", inicio: "2020-12-01T10:00:00.000Z" },
      { id: "p-2", idEquipo: portatil, persona: "eva.ruiz@empresa.com", devolucion: "2020-11-28", estado: "devuelto", inicio: "2020-11-21T10:00:00.000Z" },
      { id: "p-4", idEquipo: monitor, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "reservado", inicio: "2020-12-02T10:00:00.000Z" },
    ];
    for (const p of prestamos) await almacen.guardar(PRESTAMOS, p.id, p);
    expect(await obtenerHistorial(almacen, portatil)).toEqual({
      tipo: "historial",
      entradas: [
        { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" },
        { persona: "eva.ruiz@empresa.com", devolucion: "2020-11-28", estado: "devuelto" },
        { persona: "luis.gomez@empresa.com", devolucion: "2020-11-20", estado: "devuelto" },
      ],
    });
  });

  it("un préstamo entregado aparece en estado prestado", async () => {
    const portatil = await darDeAlta("Portátil 07");
    await solicitarEquipo(almacen, portatil, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, ANTES);
    await entregarEquipo(almacen, portatil);
    expect(await obtenerHistorial(almacen, portatil)).toEqual({
      tipo: "historial",
      entradas: [{ persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" }],
    });
  });

  it("un equipo que nunca se ha prestado tiene el historial vacío", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await pedir(`/api/equipos/${portatil}/historial`, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("sin ningún equipo con el id consultado, un técnico de IT recibe 404 «No existe el equipo»", async () => {
    const respuesta = await pedir("/api/equipos/no-existe/historial", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, consulta el historial del «Portátil 07» y recibe 403 «Solo IT puede hacer esto.»", async () => {
    const portatil = await portatilConHistorial();
    const respuesta = await pedir(`/api/equipos/${portatil}/historial`, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin token responde 401 «Inicia sesión con Google.»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const respuesta = await pedir(`/api/equipos/${portatil}/historial`);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("esCuentaDeIt", () => {
  it("solo acepta los correos de CORREOS_IT, sin distinguir mayúsculas ni espacios", () => {
    expect(esCuentaDeIt("tecnico@empresa.com", "tecnico@empresa.com")).toBe(true);
    expect(esCuentaDeIt("Tecnico@Empresa.com", " otra@empresa.com , TECNICO@empresa.com")).toBe(true);
    expect(esCuentaDeIt("ana.perez@empresa.com", "tecnico@empresa.com")).toBe(false);
    expect(esCuentaDeIt("", "tecnico@empresa.com")).toBe(false);
    expect(esCuentaDeIt("tecnico@empresa.com", undefined)).toBe(false);
  });
});

describe("solicitarEquipo con el reloj fijado", () => {
  // 2026-12-09 en Madrid: a las 23:30 UTC del día 8 ya es día 9 en Madrid (UTC+1 en invierno).
  const HOY_EN_MADRID = new Date("2026-12-08T23:30:00Z");

  it("con hoy 2026-12-09 en Madrid rechaza 2026-12-08 con «La fecha de devolución ya ha pasado»", async () => {
    const portatil = await darDeAlta("Portátil 07");
    expect(await solicitarEquipo(almacen, portatil, "ana.perez@empresa.com", { devolucion: "2026-12-08" }, HOY_EN_MADRID)).toEqual({
      tipo: "error",
      status: 400,
      error: "La fecha de devolución ya ha pasado",
    });
  });

  it("con hoy 2026-12-09 en Madrid acepta devolverlo hoy mismo", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const resultado = await solicitarEquipo(almacen, portatil, "ana.perez@empresa.com", { devolucion: "2026-12-09" }, HOY_EN_MADRID);
    expect(resultado).toEqual({
      tipo: "reservado",
      equipo: { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2026-12-09" },
    });
  });
});

describe("fechas", () => {
  it("hoyEnMadrid da la fecha de Madrid, no la de UTC", () => {
    expect(hoyEnMadrid(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
    expect(hoyEnMadrid(new Date("2026-07-15T21:59:00Z"))).toBe("2026-07-15");
    expect(hoyEnMadrid(new Date("2026-07-15T22:00:00Z"))).toBe("2026-07-16");
  });

  it("esFechaReal acepta solo fechas AAAA-MM-DD que existen", () => {
    expect(esFechaReal("2099-11-20")).toBe(true);
    expect(esFechaReal("2028-02-29")).toBe(true);
    expect(esFechaReal("2026-02-30")).toBe(false);
    expect(esFechaReal("2027-02-29")).toBe(false);
    expect(esFechaReal("2026-13-01")).toBe(false);
    expect(esFechaReal("2099-11-20T00:00")).toBe(false);
  });
});

describe("equiposConEstado", () => {
  it("sin equipos da una lista vacía", async () => {
    expect(await equiposConEstado(almacen)).toEqual([]);
  });

  it("da cada equipo con su estado; los reservados o prestados, con la persona y la fecha de devolución", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const proyector = await darDeAlta("Proyector 02");
    const prestado: EstadoEquipo = { idEquipo: proyector, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", idPrestamo: "p-1" };
    await almacen.guardar(ESTADOS, proyector, prestado);
    expect(await equiposConEstado(almacen)).toEqual([
      { id: portatil, nombre: "Portátil 07", estado: "disponible" },
      { id: proyector, nombre: "Proyector 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });
});
