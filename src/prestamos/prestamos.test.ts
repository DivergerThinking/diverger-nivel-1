import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import { verificadorGoogle } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { crearServidor } from "../../app/server.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { listarEquipos, rutas } from "./index.js";
import {
  entregarEquipo,
  ESTADOS,
  esFechaReal,
  HISTORIAL,
  hoyEnMadrid,
  listarVencidos,
  obtenerHistorial,
  prestarEquipo,
  registrarDevolucion,
  solicitarEquipo,
} from "./prestamos.js";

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
    "token-luis": { aud: "cliente-de-la-aplicacion", email: "luis.gomez@empresa.com", email_verified: true },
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

function solicitar(id: string, token: string | undefined, payload: unknown = { devolucion: "2099-11-20" }) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/solicitud`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: payload as object,
  });
}

describe("POST /api/equipos/{id}/solicitud: pedir un equipo disponible (HU-PRE-01)", () => {
  it("la empleada recibe 201 con el equipo reservado a su nombre hasta 2099-11-20", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, "token-ana");
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await equipos("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("deja la reserva en el historial del equipo", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    const historial = await almacen.listar<Record<string, unknown>>(HISTORIAL);
    expect(historial).toHaveLength(1);
    expect(historial[0]).toMatchObject({ equipo: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" });
  });

  it("con el equipo reservado por luis.gomez@empresa.com recibe 409 con «El equipo no está disponible»", async () => {
    const id = await alta("Portátil 07");
    expect((await solicitar(id, "token-luis")).statusCode).toBe(201);
    const respuesta = await solicitar(id, "token-ana");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    const [portatil] = (await equipos("token-ana")).json<Array<Record<string, unknown>>>();
    expect(portatil?.persona).toBe("luis.gomez@empresa.com");
  });

  it("con el equipo prestado recibe 409 con «El equipo no está disponible»", async () => {
    const id = await alta("Portátil 07");
    await almacen.guardar(ESTADOS, id, { id, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await solicitar(id, "token-ana");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("de dos solicitudes a la vez, una recibe 201, la otra 409 y el equipo queda reservado a una sola persona", async () => {
    const id = await alta("Portátil 07");
    const respuestas = await Promise.all([solicitar(id, "token-ana"), solicitar(id, "token-luis")]);
    const codigos = respuestas.map((r) => r.statusCode).sort((a, b) => a - b);
    expect(codigos).toEqual([201, 409]);
    const rechazada = respuestas.find((r) => r.statusCode === 409);
    expect(rechazada?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganadora = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string }>().persona;
    const lista = (await equipos("token-ana")).json<Array<Record<string, unknown>>>();
    expect(lista).toEqual([{ id, nombre: "Portátil 07", estado: "reservado", persona: ganadora, devolucion: "2099-11-20" }]);
    expect(await almacen.listar(HISTORIAL)).toHaveLength(1);
  });

  it("con un equipo que no existe recibe 404 con «No existe el equipo»", async () => {
    const respuesta = await solicitar("no-existe", "token-ana");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin fecha de devolución recibe 400 con «Falta la fecha de devolución»", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, "token-ana", {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("con una fecha que no existe recibe 400 con «La fecha de devolución no es válida» y el equipo sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, "token-ana", { devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect((await equipos("token-ana")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("sin token recibe 401 con «Inicia sesión con Google.» y no reserva nada", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await almacen.listar(ESTADOS)).toEqual([]);
  });
});

describe("solicitarEquipo", () => {
  it("guarda en el historial la fecha del reloj que recibe", async () => {
    const id = await alta("Portátil 07");
    await solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, () => new Date("2020-11-20T10:00:00Z"), () => "h-1");
    expect(await almacen.obtener(HISTORIAL, "h-1")).toEqual({
      id: "h-1",
      equipo: id,
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      estado: "reservado",
      creado: "2020-11-20T10:00:00.000Z",
    });
  });
});

describe("validar la fecha de devolución al pedir un equipo (HU-PRE-05)", () => {
  /** Las 10:00 en Madrid del 2026-12-06: el reloj fijo de los criterios, para que el test no dependa del día. */
  const HOY = () => new Date("2026-12-06T09:00:00Z");

  it("con hoy 2026-12-06 en Madrid y devolución 2026-12-06 reserva el equipo con esa devolución", async () => {
    const id = await alta("Portátil 07");
    const equipo = await solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2026-12-06" }, HOY);
    expect(equipo).toEqual({ id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2026-12-06" });
  });

  it("con hoy 2026-12-06 en Madrid y devolución 2026-12-05 falla con 400 «La fecha de devolución ya ha pasado» y no reserva", async () => {
    const id = await alta("Portátil 07");
    const intento = solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2026-12-05" }, HOY);
    await expect(intento).rejects.toMatchObject({ status: 400, message: "La fecha de devolución ya ha pasado" });
    expect(await almacen.listar(ESTADOS)).toEqual([]);
    expect(await almacen.listar(HISTORIAL)).toEqual([]);
  });

  it("«hoy» es el día en Madrid: a las 23:30 UTC del 2026-12-05 ya es 2026-12-06 y 2026-12-05 ha pasado", async () => {
    const id = await alta("Portátil 07");
    const intento = solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2026-12-05" }, () => new Date("2026-12-05T23:30:00Z"));
    await expect(intento).rejects.toMatchObject({ status: 400, message: "La fecha de devolución ya ha pasado" });
  });

  it("una fecha que no existe falla con «La fecha de devolución no es válida» aunque sea pasada", async () => {
    const id = await alta("Portátil 07");
    const intento = solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2026-02-30" }, HOY);
    await expect(intento).rejects.toMatchObject({ status: 400, message: "La fecha de devolución no es válida" });
  });

  it("POST con una fecha pasada recibe 400 con «La fecha de devolución ya ha pasado» y el equipo sigue disponible", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, "token-ana", { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect((await equipos("token-ana")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("POST con {\"devolucion\": \"2026-02-30\"} recibe 400 con «La fecha de devolución no es válida»", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, "token-ana", { devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("POST con {} recibe 400 con «Falta la fecha de devolución»", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await solicitar(id, "token-ana", {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });
});

function entregar(id: string, token: string | undefined) {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("POST /api/equipos/{id}/entrega: entregar un equipo reservado (HU-PRE-02)", () => {
  it("IT recibe 200 con el equipo prestado a ana.perez@empresa.com hasta 2099-11-20, la persona y fecha de la solicitud", async () => {
    const id = await alta("Portátil 07");
    expect((await solicitar(id, "token-ana", { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await entregar(id, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await equipos("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("la reserva del historial pasa a préstamo, sin añadir otra entrada", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    await entregar(id, "token-it");
    const historial = await almacen.listar<Record<string, unknown>>(HISTORIAL);
    expect(historial).toHaveLength(1);
    expect(historial[0]).toMatchObject({ equipo: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" });
  });

  it("con el equipo disponible recibe 409 con «El equipo no está reservado»", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await entregar(id, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect((await equipos("token-it")).json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("con el equipo ya prestado recibe 409 con «El equipo no está reservado»", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    expect((await entregar(id, "token-it")).statusCode).toBe(200);
    const respuesta = await entregar(id, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("la propia ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 con «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    const respuesta = await entregar(id, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos("token-ana")).json()).toEqual([
      { id, nombre: "Portátil 07", estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("IT con un equipo que no existe recibe 404 con «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin token recibe 401 con «Inicia sesión con Google.» y el equipo sigue reservado", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    const respuesta = await entregar(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    const [portatil] = (await equipos("token-ana")).json<Array<Record<string, unknown>>>();
    expect(portatil?.estado).toBe("reservado");
  });

  it("de dos entregas a la vez, una recibe 200 y la otra 409 con «El equipo no está reservado»", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    const respuestas = await Promise.all([entregar(id, "token-it"), entregar(id, "token-inventario")]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está reservado" });
  });
});

describe("entregarEquipo", () => {
  it("una reserva sin enlace a su historial se apunta como préstamo nuevo con la fecha del reloj", async () => {
    const id = await alta("Portátil 07");
    await almacen.guardar(ESTADOS, id, { id, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const equipo = await entregarEquipo(almacen, id, "it@empresa.com", () => new Date("2020-11-20T10:00:00Z"), () => "h-2");
    expect(equipo).toEqual({ id, nombre: "Portátil 07", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(await almacen.obtener(HISTORIAL, "h-2")).toEqual({
      id: "h-2",
      equipo: id,
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
      estado: "prestado",
      creado: "2020-11-20T10:00:00.000Z",
    });
  });

  it("comprueba que es de IT antes que nada: a quien no lo es le da 403 aunque el equipo no exista", async () => {
    await expect(entregarEquipo(almacen, "no-existe", "ana.perez@empresa.com")).rejects.toMatchObject({ status: 403, message: "Solo IT puede hacer esto." });
  });

  it("CORREOS_IT se compara sin distinguir mayúsculas", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    vi.stubEnv("CORREOS_IT", "IT@empresa.com");
    const equipo = await entregarEquipo(almacen, id, "it@empresa.com");
    expect(equipo.estado).toBe("prestado");
  });
});

function prestar(id: string, token: string | undefined, payload: unknown = { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/prestamo`,
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload: payload as object,
  });
}

function vencidos(token: string | undefined) {
  return app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("POST /api/equipos/{id}/prestamo: prestar un equipo en el mostrador (HU-PRE-03)", () => {
  it("IT recibe 201 con el equipo prestado a ana.perez@empresa.com hasta 2099-11-20", async () => {
    const id = await alta("Proyector 02");
    const respuesta = await prestar(id, "token-it");
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id, nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect((await equipos("token-ana")).json()).toEqual([
      { id, nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("deja el préstamo en el historial del equipo", async () => {
    const id = await alta("Proyector 02");
    await prestar(id, "token-it");
    const historial = await almacen.listar<Record<string, unknown>>(HISTORIAL);
    expect(historial).toHaveLength(1);
    expect(historial[0]).toMatchObject({ equipo: id, persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "prestado" });
  });

  it("con una devolución pasada recibe 201 y el préstamo aparece en GET /api/prestamos/vencidos", async () => {
    const id = await alta("Proyector 02");
    const respuesta = await prestar(id, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ estado: "prestado", devolucion: "2020-11-20" });
    const lista = await vencidos("token-it");
    expect(lista.statusCode).toBe(200);
    expect(lista.json()).toEqual([{ id, nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-20" }]);
  });

  it("con el equipo reservado por luis.gomez@empresa.com recibe 409 con «El equipo no está disponible»", async () => {
    const id = await alta("Proyector 02");
    expect((await solicitar(id, "token-luis")).statusCode).toBe(201);
    const respuesta = await prestar(id, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    const [proyector] = (await equipos("token-it")).json<Array<Record<string, unknown>>>();
    expect(proyector).toMatchObject({ estado: "reservado", persona: "luis.gomez@empresa.com" });
  });

  it("con el equipo ya prestado recibe 409 con «El equipo no está disponible»", async () => {
    const id = await alta("Proyector 02");
    expect((await prestar(id, "token-it")).statusCode).toBe(201);
    const respuesta = await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("de una solicitud y un préstamo a la vez, uno recibe 201, el otro 409 y el equipo queda a nombre de una sola persona", async () => {
    const id = await alta("Proyector 02");
    const respuestas = await Promise.all([solicitar(id, "token-luis"), prestar(id, "token-it")]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([201, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está disponible" });
    const ganador = respuestas.find((r) => r.statusCode === 201)?.json<{ persona: string; estado: string }>();
    const lista = (await equipos("token-it")).json<Array<Record<string, unknown>>>();
    expect(lista).toEqual([{ id, nombre: "Proyector 02", estado: ganador?.estado, persona: ganador?.persona, devolucion: "2099-11-20" }]);
    expect(await almacen.listar(HISTORIAL)).toHaveLength(1);
  });

  it("IT con un equipo que no existe recibe 404 con «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it.each([
    [{ devolucion: "2099-11-20" }],
    [{ persona: "ana.perez@empresa.com" }],
    [{ persona: "  ", devolucion: "2099-11-20" }],
    [{}],
  ])("con %j recibe 400 con «Faltan la persona o la fecha de devolución» y el equipo sigue disponible", async (payload) => {
    const id = await alta("Proyector 02");
    const respuesta = await prestar(id, "token-it", payload);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    expect((await equipos("token-it")).json()).toEqual([{ id, nombre: "Proyector 02", estado: "disponible" }]);
  });

  it("con {\"devolucion\": \"2026-02-30\"} recibe 400 con «La fecha de devolución no es válida» y el equipo sigue disponible", async () => {
    const id = await alta("Proyector 02");
    const respuesta = await prestar(id, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect((await equipos("token-it")).json()).toEqual([{ id, nombre: "Proyector 02", estado: "disponible" }]);
  });

  it("ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 con «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const id = await alta("Proyector 02");
    const respuesta = await prestar(id, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos("token-ana")).json()).toEqual([{ id, nombre: "Proyector 02", estado: "disponible" }]);
  });

  it("sin token recibe 401 con «Inicia sesión con Google.» y no presta nada", async () => {
    const id = await alta("Proyector 02");
    const respuesta = await prestar(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await almacen.listar(ESTADOS)).toEqual([]);
  });
});

describe("prestarEquipo", () => {
  /** Las 10:00 en Madrid del 2026-12-06: el reloj fijo de los criterios, para que el test no dependa del día. */
  const HOY = () => new Date("2026-12-06T09:00:00Z");

  it("con hoy 2026-12-06 en Madrid y devolución 2026-12-01 presta el equipo y el préstamo está vencido", async () => {
    const id = await alta("Proyector 02");
    const equipo = await prestarEquipo(almacen, id, "it@empresa.com", { persona: "ana.perez@empresa.com", devolucion: "2026-12-01" }, HOY, () => "h-3");
    expect(equipo).toEqual({ id, nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-01" });
    expect(await listarVencidos(almacen, "it@empresa.com", HOY)).toEqual([
      { id, nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2026-12-01" },
    ]);
    expect(await almacen.obtener(HISTORIAL, "h-3")).toMatchObject({ estado: "prestado", creado: "2026-12-06T09:00:00.000Z" });
  });

  it("comprueba que es de IT antes que nada: a quien no lo es le da 403 aunque falten los datos", async () => {
    await expect(prestarEquipo(almacen, "no-existe", "ana.perez@empresa.com", {})).rejects.toMatchObject({ status: 403, message: "Solo IT puede hacer esto." });
  });
});

describe("listarVencidos", () => {
  const HOY = () => new Date("2026-12-06T09:00:00Z");

  it("da los prestados con devolución anterior a hoy, del más antiguo al más reciente, sin reservas ni los que vencen hoy", async () => {
    const monitor = await alta("Monitor 03");
    const proyector = await alta("Proyector 02");
    const portatil = await alta("Portátil 07");
    const raton = await alta("Ratón 01");
    await almacen.guardar(ESTADOS, monitor, { id: monitor, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2026-11-30" });
    await almacen.guardar(ESTADOS, proyector, { id: proyector, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-11-15" });
    await almacen.guardar(ESTADOS, portatil, { id: portatil, estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2026-12-06" });
    await almacen.guardar(ESTADOS, raton, { id: raton, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2026-11-01" });
    expect(await listarVencidos(almacen, "it@empresa.com", HOY)).toEqual([
      { id: proyector, nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2026-11-15" },
      { id: monitor, nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2026-11-30" },
    ]);
  });

  it("a quien no es de IT le da 403 con «Solo IT puede hacer esto.»", async () => {
    await expect(listarVencidos(almacen, "ana.perez@empresa.com", HOY)).rejects.toMatchObject({ status: 403, message: "Solo IT puede hacer esto." });
  });

  it("GET /api/prestamos/vencidos de quien no es de IT recibe 403", async () => {
    const respuesta = await vencidos("token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });
});

describe("GET /api/prestamos/vencidos: ver los préstamos vencidos (HU-SEG-01)", () => {
  /** Las 10:00 en Madrid del 2026-12-06: el reloj fijo de los criterios, para que el test no dependa del día. */
  const HOY = () => new Date("2026-12-06T09:00:00Z");

  it("criterio 1: con «Monitor 03» hasta el 2026-11-30 y «Proyector 02» hasta el 2026-11-15, da primero el Proyector 02 con id, nombre, persona y devolución", async () => {
    const monitor = await alta("Monitor 03");
    const proyector = await alta("Proyector 02");
    await prestarEquipo(almacen, monitor, "it@empresa.com", { persona: "luis.gomez@empresa.com", devolucion: "2026-11-30" }, HOY);
    await prestarEquipo(almacen, proyector, "it@empresa.com", { persona: "ana.perez@empresa.com", devolucion: "2026-11-15" }, HOY);
    expect(await listarVencidos(almacen, "it@empresa.com", HOY)).toEqual([
      { id: proyector, nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2026-11-15" },
      { id: monitor, nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2026-11-30" },
    ]);
  });

  it("criterio 1 por HTTP: IT recibe 200 con los vencidos del más antiguo al más reciente", async () => {
    const monitor = await alta("Monitor 03");
    const proyector = await alta("Proyector 02");
    await prestar(monitor, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2020-11-30" });
    await prestar(proyector, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2020-11-15" });
    const respuesta = await vencidos("token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { id: proyector, nombre: "Proyector 02", persona: "ana.perez@empresa.com", devolucion: "2020-11-15" },
      { id: monitor, nombre: "Monitor 03", persona: "luis.gomez@empresa.com", devolucion: "2020-11-30" },
    ]);
  });

  it("criterio 2: con solo «Portátil 07» prestado hasta hoy, 2026-12-06, la lista está vacía", async () => {
    const portatil = await alta("Portátil 07");
    await prestarEquipo(almacen, portatil, "it@empresa.com", { persona: "ana.perez@empresa.com", devolucion: "2026-12-06" }, HOY);
    expect(await listarVencidos(almacen, "it@empresa.com", HOY)).toEqual([]);
  });

  it("criterio 2 por HTTP: sin préstamos vencidos IT recibe 200 con una lista vacía", async () => {
    const portatil = await alta("Portátil 07");
    await prestar(portatil, "token-it", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await vencidos("token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("criterio 3: «Monitor 04» reservado hasta el 2026-11-01 no aparece en la lista", async () => {
    const monitor = await alta("Monitor 04");
    await almacen.guardar(ESTADOS, monitor, { id: monitor, estado: "reservado", persona: "ana.perez@empresa.com", devolucion: "2026-11-01" });
    expect(await listarVencidos(almacen, "it@empresa.com", HOY)).toEqual([]);
  });

  it("criterio 4: ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 con «Solo IT puede hacer esto.»", async () => {
    const respuesta = await vencidos("token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("sin token recibe 401 con «Inicia sesión con Google.»", async () => {
    const respuesta = await vencidos(undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

function devolver(id: string, token: string | undefined) {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("POST /api/equipos/{id}/devolucion: apuntar la devolución de un equipo (HU-PRE-04)", () => {
  it("IT recibe 200 con el equipo disponible, sin persona ni devolución", async () => {
    const id = await alta("Monitor 03");
    expect((await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await devolver(id, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Monitor 03", estado: "disponible" });
    expect((await equipos("token-luis")).json()).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("el préstamo del historial pasa a devuelto, sin añadir otra entrada", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    await devolver(id, "token-it");
    const historial = await almacen.listar<Record<string, unknown>>(HISTORIAL);
    expect(historial).toHaveLength(1);
    expect(historial[0]).toMatchObject({ equipo: id, persona: "luis.gomez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" });
  });

  it("un equipo devuelto se puede volver a pedir", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    await devolver(id, "token-it");
    const respuesta = await solicitar(id, "token-ana");
    expect(respuesta.statusCode).toBe(201);
    expect(await almacen.listar(HISTORIAL)).toHaveLength(2);
  });

  it("un préstamo vencido deja de estar entre los vencidos al devolverlo", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2020-11-20" });
    await devolver(id, "token-it");
    expect((await vencidos("token-it")).json()).toEqual([]);
  });

  it("con el equipo reservado por luis.gomez@empresa.com recibe 409 con «El equipo no está prestado» y sigue reservado", async () => {
    const id = await alta("Monitor 03");
    expect((await solicitar(id, "token-luis")).statusCode).toBe(201);
    const respuesta = await devolver(id, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    const [monitor] = (await equipos("token-it")).json<Array<Record<string, unknown>>>();
    expect(monitor).toMatchObject({ estado: "reservado", persona: "luis.gomez@empresa.com" });
  });

  it("con el equipo disponible recibe 409 con «El equipo no está prestado»", async () => {
    const id = await alta("Monitor 03");
    const respuesta = await devolver(id, "token-it");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("el propio luis.gomez@empresa.com, que no está en CORREOS_IT, recibe 403 con «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await devolver(id, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await equipos("token-luis")).json()).toEqual([
      { id, nombre: "Monitor 03", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("IT con un equipo que no existe recibe 404 con «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin token recibe 401 con «Inicia sesión con Google.» y el equipo sigue prestado", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuesta = await devolver(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    const [monitor] = (await equipos("token-it")).json<Array<Record<string, unknown>>>();
    expect(monitor?.estado).toBe("prestado");
  });

  it("de dos devoluciones a la vez, una recibe 200 y la otra 409 con «El equipo no está prestado»", async () => {
    const id = await alta("Monitor 03");
    await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const respuestas = await Promise.all([devolver(id, "token-it"), devolver(id, "token-inventario")]);
    expect(respuestas.map((r) => r.statusCode).sort((a, b) => a - b)).toEqual([200, 409]);
    expect(respuestas.find((r) => r.statusCode === 409)?.json()).toEqual({ error: "El equipo no está prestado" });
  });
});

describe("registrarDevolucion", () => {
  it("un préstamo sin enlace a su historial deja el equipo disponible", async () => {
    const id = await alta("Monitor 03");
    await almacen.guardar(ESTADOS, id, { id, estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" });
    const equipo = await registrarDevolucion(almacen, id, "it@empresa.com");
    expect(equipo).toEqual({ id, nombre: "Monitor 03", estado: "disponible" });
    expect(await listarEquipos(almacen)).toEqual([{ id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("comprueba que es de IT antes que nada: a quien no lo es le da 403 aunque el equipo no exista", async () => {
    await expect(registrarDevolucion(almacen, "no-existe", "luis.gomez@empresa.com")).rejects.toMatchObject({
      status: 403,
      message: "Solo IT puede hacer esto.",
    });
  });
});

function historial(id: string, token: string | undefined) {
  return app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: token ? { authorization: `Bearer ${token}` } : {} });
}

describe("GET /api/equipos/{id}/historial: consultar el historial de un equipo (HU-SEG-02)", () => {
  it("criterio 1: IT recibe 200 con primero la reserva de ana.perez@empresa.com y después el préstamo devuelto de luis.gomez@empresa.com", async () => {
    const id = await alta("Portátil 07");
    expect((await prestar(id, "token-it", { persona: "luis.gomez@empresa.com", devolucion: "2026-11-10" })).statusCode).toBe(201);
    expect((await devolver(id, "token-it")).statusCode).toBe(200);
    expect((await solicitar(id, "token-ana", { devolucion: "2099-11-20" })).statusCode).toBe(201);
    const respuesta = await historial(id, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2026-11-10", estado: "devuelto" },
    ]);
  });

  it("criterio 2: IT con el id «no-existe» recibe 404 con «No existe el equipo»", async () => {
    const respuesta = await historial("no-existe", "token-it");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("criterio 3: ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 con «Solo IT puede hacer esto.»", async () => {
    const id = await alta("Portátil 07");
    await solicitar(id, "token-ana");
    const respuesta = await historial(id, "token-ana");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });

  it("un equipo sin préstamos tiene el historial vacío", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await historial(id, "token-it");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("sin token recibe 401 con «Inicia sesión con Google.»", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await historial(id, undefined);
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("obtenerHistorial", () => {
  it("da solo los préstamos del equipo, del más reciente al más antiguo según cuándo se crearon", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 03");
    const cuentaDeIT = "it@empresa.com";
    const ids = ["h-1", "h-2", "h-3"];
    const nuevoId = () => ids.shift() ?? "h-x";
    await prestarEquipo(almacen, portatil, cuentaDeIT, { persona: "luis.gomez@empresa.com", devolucion: "2020-11-10" }, () => new Date("2020-11-01T10:00:00Z"), nuevoId);
    await registrarDevolucion(almacen, portatil, cuentaDeIT);
    await prestarEquipo(almacen, monitor, cuentaDeIT, { persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" }, () => new Date("2020-11-05T10:00:00Z"), nuevoId);
    await prestarEquipo(almacen, portatil, cuentaDeIT, { persona: "ana.perez@empresa.com", devolucion: "2020-11-30" }, () => new Date("2020-11-15T10:00:00Z"), nuevoId);
    await registrarDevolucion(almacen, portatil, cuentaDeIT);
    expect(await obtenerHistorial(almacen, portatil, cuentaDeIT)).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2020-11-30", estado: "devuelto" },
      { persona: "luis.gomez@empresa.com", devolucion: "2020-11-10", estado: "devuelto" },
    ]);
  });

  it("el préstamo en curso va primero aunque se creara en el mismo instante que el devuelto", async () => {
    const id = await alta("Portátil 07");
    const mismo = () => new Date("2020-11-20T10:00:00Z");
    await prestarEquipo(almacen, id, "it@empresa.com", { persona: "luis.gomez@empresa.com", devolucion: "2020-11-25" }, mismo);
    await registrarDevolucion(almacen, id, "it@empresa.com");
    await solicitarEquipo(almacen, id, "ana.perez@empresa.com", { devolucion: "2099-11-20" }, mismo);
    expect(await obtenerHistorial(almacen, id, "it@empresa.com")).toEqual([
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "reservado" },
      { persona: "luis.gomez@empresa.com", devolucion: "2020-11-25", estado: "devuelto" },
    ]);
  });

  it("comprueba que es de IT antes que nada: a quien no lo es le da 403 aunque el equipo no exista", async () => {
    await expect(obtenerHistorial(almacen, "no-existe", "ana.perez@empresa.com")).rejects.toMatchObject({
      status: 403,
      message: "Solo IT puede hacer esto.",
    });
  });

  it("con un equipo que no existe falla con 404 «No existe el equipo»", async () => {
    await expect(obtenerHistorial(almacen, "no-existe", "it@empresa.com")).rejects.toMatchObject({ status: 404, message: "No existe el equipo" });
  });
});

describe("hoyEnMadrid", () => {
  it.each([
    ["2026-12-06T09:00:00Z", "2026-12-06"],
    ["2026-12-05T23:30:00Z", "2026-12-06"],
    ["2026-07-15T22:30:00Z", "2026-07-16"],
    ["2026-07-15T21:59:00Z", "2026-07-15"],
  ])("a las %s es %s en Madrid", (instante, dia) => {
    expect(hoyEnMadrid(new Date(instante))).toBe(dia);
  });
});

describe("esFechaReal", () => {
  it.each(["2099-11-20", "2096-02-29", "2020-01-01"])("%s es una fecha real", (fecha) => {
    expect(esFechaReal(fecha)).toBe(true);
  });

  it.each(["2099-02-30", "2099-13-01", "2097-02-29", "20-11-2099", "2099-11-20T00:00", "mañana"])("%s no lo es", (fecha) => {
    expect(esFechaReal(fecha)).toBe(false);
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
