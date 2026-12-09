import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { esDeIT } from "./acceso.js";
import { rutas } from "./index.js";
import { entregarEquipo } from "./prestamos.js";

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

/** Deja el equipo reservado a la persona, como lo hace la solicitud. */
async function reservar(id: string, persona: string, devolucion: string): Promise<void> {
  await almacen.transaccion((tx) => {
    tx.guardar("estadosEquipo", id, { estado: "reservado", persona, devolucion });
    return Promise.resolve();
  });
}

function entregar(id: string, token?: string) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/entrega`,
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

describe("POST /api/equipos/{id}/entrega", () => {
  it("un técnico de IT entrega el equipo reservado: prestado con la misma persona y fecha", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await reservar(equipo.id, LUIS.email, "2099-11-20");
    const respuesta = await entregar(equipo.id, "ana");
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({
      id: equipo.id,
      nombre: "Portátil 07",
      estado: "prestado",
      persona: LUIS.email,
      devolucion: "2099-11-20",
    });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json()).toEqual([
      { id: equipo.id, nombre: "Portátil 07", estado: "prestado", persona: LUIS.email, devolucion: "2099-11-20" },
    ]);
  });

  it("escribe en el historial una línea prestado con la misma persona y fecha", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await reservar(equipo.id, LUIS.email, "2099-11-20");
    await entregar(equipo.id, "ana");
    const lineas = await almacen.listar<{ equipo: string; persona: string; devolucion: string; estado: string }>("historialPrestamos");
    expect(lineas.map((l) => ({ equipo: l.equipo, persona: l.persona, devolucion: l.devolucion, estado: l.estado }))).toEqual([
      { equipo: equipo.id, persona: LUIS.email, devolucion: "2099-11-20", estado: "prestado" },
    ]);
  });

  it("un equipo disponible recibe 409 «El equipo no está reservado»", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await entregar(equipo.id, "ana");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("un equipo ya prestado recibe 409 «El equipo no está reservado»", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await reservar(equipo.id, LUIS.email, "2099-11-20");
    await entregar(equipo.id, "ana");
    const respuesta = await entregar(equipo.id, "ana");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
  });

  it("quien no es de IT recibe 403 «Solo IT puede hacer esto.» y el equipo sigue reservado", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await reservar(equipo.id, LUIS.email, "2099-11-20");
    const respuesta = await entregar(equipo.id, "luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    const lista = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(lista.json<{ estado: string }[]>()[0]?.estado).toBe("reservado");
  });

  it("un equipo que no existe recibe 404 «No existe el equipo»", async () => {
    const respuesta = await entregar("no-existe", "ana");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await entregar("no-existe");
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });

  it("de dos entregas a la vez, una sale bien y la otra recibe 409", async () => {
    const equipo = await crearEquipo("Portátil 07");
    await reservar(equipo.id, LUIS.email, "2099-11-20");
    const resultados = await Promise.allSettled([entregarEquipo(almacen, equipo.id), entregarEquipo(almacen, equipo.id)]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rechazada = resultados.find((r) => r.status === "rejected");
    expect(rechazada?.status === "rejected" && (rechazada.reason as Error).message).toBe("El equipo no está reservado");
  });
});

describe("esDeIT", () => {
  it("compara sin distinguir mayúsculas ni espacios y, sin CORREOS_IT, nadie es de IT", () => {
    expect(esDeIT("Ana.Perez@empresa.com", " otro@empresa.com , ana.perez@empresa.com ")).toBe(true);
    expect(esDeIT("luis.gomez@empresa.com", "ana.perez@empresa.com")).toBe(false);
    expect(esDeIT("ana.perez@empresa.com", undefined)).toBe(false);
  });
});
