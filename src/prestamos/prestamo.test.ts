import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { prestarEquipo, solicitarEquipo } from "./prestamos.js";

const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const LUIS = { email: "luis.gomez@empresa.com", nombre: "Luis" };
const TECNICO = { email: "tecnico@empresa.com", nombre: "Técnico" };

let app: FastifyInstance;
let almacen: Almacen;
let correosIT: string | undefined;

async function crearEquipo(nombre: string): Promise<{ id: string }> {
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer tecnico" },
    payload: { nombre },
  });
  return respuesta.json<{ id: string }>();
}

function prestar(id: string, token: string, payload?: unknown) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/prestamo`,
    ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}),
    ...(payload !== undefined ? { payload: payload as object } : {}),
  });
}

beforeEach(async () => {
  correosIT = process.env["CORREOS_IT"];
  process.env["CORREOS_IT"] = TECNICO.email;
  almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    const personas: Record<string, typeof ANA> = { "Bearer ana": ANA, "Bearer luis": LUIS, "Bearer tecnico": TECNICO };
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

describe("POST /api/equipos/{id}/prestamo", () => {
  it("IT presta el equipo disponible: 201 prestado con la persona y la fecha, y lo enseña la lista", async () => {
    const equipo = await crearEquipo("Monitor 03");
    const respuesta = await prestar(equipo.id, "tecnico", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id: equipo.id,
      nombre: "Monitor 03",
      estado: "prestado",
      persona: ANA.email,
      devolucion: "2099-11-20",
    });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json()).toEqual([
      { id: equipo.id, nombre: "Monitor 03", estado: "prestado", persona: ANA.email, devolucion: "2099-11-20" },
    ]);
  });

  it("acepta una fecha anterior a hoy", async () => {
    const equipo = await crearEquipo("Monitor 03");
    const respuesta = await prestar(equipo.id, "tecnico", { persona: ANA.email, devolucion: "2020-12-01" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json<{ devolucion: string }>().devolucion).toBe("2020-12-01");
  });

  it("escribe en el historial una línea prestado con la persona y la fecha", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await prestar(equipo.id, "tecnico", { persona: ANA.email, devolucion: "2099-11-20" });
    const lineas = await almacen.listar<{ equipo: string; persona: string; devolucion: string; estado: string }>("historialPrestamos");
    expect(lineas.map((l) => ({ equipo: l.equipo, persona: l.persona, devolucion: l.devolucion, estado: l.estado }))).toEqual([
      { equipo: equipo.id, persona: ANA.email, devolucion: "2099-11-20", estado: "prestado" },
    ]);
  });

  it.each([
    [{ devolucion: "2099-11-20" }],
    [{ persona: ANA.email }],
    [{ persona: "  ", devolucion: "2099-11-20" }],
    [{}],
  ])("con %j recibe 400 «Faltan la persona o la fecha de devolución»", async (cuerpo) => {
    const equipo = await crearEquipo("Monitor 03");
    const respuesta = await prestar(equipo.id, "tecnico", cuerpo);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it("sin cuerpo recibe 400 «Faltan la persona o la fecha de devolución»", async () => {
    const equipo = await crearEquipo("Monitor 03");
    const respuesta = await prestar(equipo.id, "tecnico");
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
  });

  it.each(["2099-02-30", "mañana", "20-11-2099"])("la fecha %s recibe 400 «La fecha de devolución no es válida»", async (fecha) => {
    const equipo = await crearEquipo("Monitor 03");
    const respuesta = await prestar(equipo.id, "tecnico", { persona: ANA.email, devolucion: fecha });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("un equipo reservado recibe 409 «El equipo no está disponible» y sigue a nombre de quien lo reservó", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await solicitarEquipo(almacen, equipo.id, LUIS.email, "2099-11-20", "2026-01-01");
    const respuesta = await prestar(equipo.id, "tecnico", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json<{ estado: string; persona: string }[]>()[0]).toMatchObject({ estado: "reservado", persona: LUIS.email });
  });

  it("un equipo ya prestado recibe 409 «El equipo no está disponible»", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await prestar(equipo.id, "tecnico", { persona: LUIS.email, devolucion: "2099-11-20" });
    const respuesta = await prestar(equipo.id, "tecnico", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
  });

  it("de una solicitud y un préstamo a la vez, una sale bien y la otra recibe 409; el equipo queda a nombre de una persona", async () => {
    const equipo = await crearEquipo("Monitor 03");
    const resultados = await Promise.allSettled([
      solicitarEquipo(almacen, equipo.id, ANA.email, "2099-11-20", "2026-01-01"),
      prestarEquipo(almacen, equipo.id, LUIS.email, "2099-11-20"),
    ]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rechazada = resultados.find((r) => r.status === "rejected");
    expect(rechazada?.status === "rejected" && (rechazada.reason as Error).message).toBe("El equipo no está disponible");
    const lineas = await almacen.listar("historialPrestamos");
    expect(lineas).toHaveLength(1);
  });

  it("quien no es de IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue disponible", async () => {
    const equipo = await crearEquipo("Monitor 03");
    const respuesta = await prestar(equipo.id, "ana", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json<{ estado: string }[]>()[0]?.estado).toBe("disponible");
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await prestar("no-existe", "tecnico", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await prestar("no-existe", "", { persona: ANA.email, devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
