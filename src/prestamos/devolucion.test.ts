import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { devolverEquipo } from "./prestamos.js";

const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const LUIS = { email: "luis.gomez@empresa.com", nombre: "Luis" };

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

async function dejarEn(id: string, estado: "reservado" | "prestado", persona: string, devolucion: string): Promise<void> {
  await almacen.transaccion((tx) => {
    tx.guardar("estadosEquipo", id, { estado, persona, devolucion });
    return Promise.resolve();
  });
}

function devolver(id: string, token?: string) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/devolucion`,
    ...(token ? { headers: { authorization: `Bearer ${token}` } } : {}),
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

describe("POST /api/equipos/{id}/devolucion", () => {
  it("un técnico de IT apunta la devolución: el equipo queda disponible, sin persona ni devolución", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await dejarEn(equipo.id, "prestado", LUIS.email, "2099-11-20");
    const respuesta = await devolver(equipo.id, "ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id: equipo.id, nombre: "Monitor 03", estado: "disponible" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json()).toEqual([{ id: equipo.id, nombre: "Monitor 03", estado: "disponible" }]);
  });

  it("escribe en el historial una línea devuelto con la persona y la fecha del préstamo", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await dejarEn(equipo.id, "prestado", LUIS.email, "2099-11-20");
    await devolver(equipo.id, "ana");
    const lineas = await almacen.listar<{ equipo: string; persona: string; devolucion: string; estado: string }>("historialPrestamos");
    expect(lineas.map((l) => ({ equipo: l.equipo, persona: l.persona, devolucion: l.devolucion, estado: l.estado }))).toEqual([
      { equipo: equipo.id, persona: LUIS.email, devolucion: "2099-11-20", estado: "devuelto" },
    ]);
  });

  it("un equipo reservado recibe 409 «El equipo no está prestado» y sigue reservado", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await dejarEn(equipo.id, "reservado", LUIS.email, "2099-11-20");
    const respuesta = await devolver(equipo.id, "ana");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json<{ estado: string }[]>()[0]?.estado).toBe("reservado");
  });

  it("un equipo disponible o ya devuelto recibe 409 «El equipo no está prestado»", async () => {
    const equipo = await crearEquipo("Monitor 03");
    expect((await devolver(equipo.id, "ana")).json()).toEqual({ error: "El equipo no está prestado" });
    await dejarEn(equipo.id, "prestado", LUIS.email, "2099-11-20");
    await devolver(equipo.id, "ana");
    const otra = await devolver(equipo.id, "ana");
    expect(otra.statusCode).toBe(409);
    expect(otra.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("quien no es de IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue prestado", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await dejarEn(equipo.id, "prestado", LUIS.email, "2099-11-20");
    const respuesta = await devolver(equipo.id, "luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json<{ estado: string }[]>()[0]?.estado).toBe("prestado");
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await devolver("no-existe", "ana");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await devolver("no-existe");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("de dos devoluciones a la vez, una sale bien y la otra recibe 409", async () => {
    const equipo = await crearEquipo("Monitor 03");
    await dejarEn(equipo.id, "prestado", LUIS.email, "2099-11-20");
    const resultados = await Promise.allSettled([devolverEquipo(almacen, equipo.id), devolverEquipo(almacen, equipo.id)]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rechazada = resultados.find((r) => r.status === "rejected");
    expect(rechazada?.status === "rejected" && (rechazada.reason as Error).message).toBe("El equipo no está prestado");
  });
});
