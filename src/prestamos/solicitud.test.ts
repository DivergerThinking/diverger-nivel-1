import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { esFechaReal, hoyEnMadrid, solicitarEquipo } from "./prestamos.js";

const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const LUIS = { email: "luis.gomez@empresa.com", nombre: "Luis" };
const HOY = "2026-12-09";

let app: FastifyInstance;
let almacen: Almacen;
let correosIT: string | undefined;

async function crearEquipo(nombre: string): Promise<{ id: string }> {
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer ana" },
    payload: { nombre },
  });
  return respuesta.json<{ id: string }>();
}

function solicitar(id: string, token: string, payload?: unknown) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/solicitud`,
    headers: { authorization: `Bearer ${token}` },
    ...(payload !== undefined ? { payload: payload as object } : {}),
  });
}

beforeEach(async () => {
  correosIT = process.env["CORREOS_IT"];
  process.env["CORREOS_IT"] = ANA.email;
  almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    const personas: Record<string, typeof ANA> = { "Bearer ana": ANA, "Bearer luis": LUIS };
    request.persona = personas[request.headers.authorization ?? ""] ?? null;
    hecho();
  });
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });
});

afterEach(async () => {
  if (correosIT === undefined) delete process.env["CORREOS_IT"];
  else process.env["CORREOS_IT"] = correosIT;
  await app.close();
});

describe("POST /api/equipos/{id}/solicitud", () => {
  it("reserva el equipo disponible a nombre de quien lo pide", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await solicitar(equipo.id, "ana", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id: equipo.id,
      nombre: "Portátil 07",
      estado: "reservado",
      persona: ANA.email,
      devolucion: "2099-11-20",
    });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json()).toEqual([
      { id: equipo.id, nombre: "Portátil 07", estado: "reservado", persona: ANA.email, devolucion: "2099-11-20" },
    ]);
  });

  it("escribe una línea de historial reservada junto al estado", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await solicitar(equipo.id, "ana", { devolucion: "2099-11-20" });
    const lineas = await almacen.listar<Record<string, unknown>>("historialPrestamos");
    expect(lineas).toHaveLength(1);
    expect(lineas[0]).toMatchObject({ equipo: equipo.id, persona: ANA.email, devolucion: "2099-11-20", estado: "reservado" });
  });

  it("rechaza una fecha que no existe con 400", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await solicitar(equipo.id, "ana", { devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("rechaza una fecha con otro formato con 400", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await solicitar(equipo.id, "ana", { devolucion: "20/11/2099" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("rechaza una fecha pasada con 400", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await solicitar(equipo.id, "ana", { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("sin fecha recibe 400 «Falta la fecha de devolución»", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await solicitar(equipo.id, "ana", {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("un equipo ya reservado recibe 409 y no cambia de persona", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await solicitar(equipo.id, "luis", { devolucion: "2099-11-20" });
    const respuesta = await solicitar(equipo.id, "ana", { devolucion: "2099-11-21" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json()).toEqual([
      { id: equipo.id, nombre: "Portátil 07", estado: "reservado", persona: LUIS.email, devolucion: "2099-11-20" },
    ]);
  });

  it("un equipo prestado recibe 409", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await almacen.guardar("estadosEquipo", equipo.id, { estado: "prestado", persona: LUIS.email, devolucion: "2099-11-20" });
    const respuesta = await solicitar(equipo.id, "ana", { devolucion: "2099-11-21" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("de dos peticiones a la vez, una recibe 201 y la otra 409", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const [a, b] = await Promise.all([
      solicitar(equipo.id, "ana", { devolucion: "2099-11-20" }),
      solicitar(equipo.id, "luis", { devolucion: "2099-11-20" }),
    ]);
    expect([a.statusCode, b.statusCode].sort()).toEqual([201, 409]);
    const perdedora = a.statusCode === 409 ? a : b;
    expect(perdedora.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.listar("historialPrestamos")).toHaveLength(1);
  });

  it("un equipo que no existe recibe 404", async () => {
    const respuesta = await solicitar("no-existe", "ana", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${equipo.id}/solicitud`,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("solicitarEquipo con el día fijado", () => {
  it("rechaza ayer con «La fecha de devolución ya ha pasado»", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await expect(solicitarEquipo(almacen, equipo.id, ANA.email, "2026-12-08", HOY)).rejects.toMatchObject({
      status: 400,
      message: "La fecha de devolución ya ha pasado",
    });
  });

  it("acepta la fecha de hoy", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await expect(solicitarEquipo(almacen, equipo.id, ANA.email, HOY, HOY)).resolves.toMatchObject({
      estado: "reservado",
      devolucion: HOY,
    });
  });
});

describe("fechas", () => {
  it("hoyEnMadrid usa el día de Madrid, no el de UTC", () => {
    expect(hoyEnMadrid(new Date("2026-12-08T23:30:00Z"))).toBe("2026-12-09");
    expect(hoyEnMadrid(new Date("2026-12-09T10:00:00Z"))).toBe("2026-12-09");
  });

  it("esFechaReal distingue fechas que existen", () => {
    expect(esFechaReal("2028-02-29")).toBe(true);
    expect(esFechaReal("2027-02-29")).toBe(false);
    expect(esFechaReal("2026-13-01")).toBe(false);
    expect(esFechaReal("2026-1-01")).toBe(false);
  });
});
