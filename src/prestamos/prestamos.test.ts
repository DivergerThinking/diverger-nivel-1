import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";

const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const LUIS = { email: "luis.gomez@empresa.com", nombre: "Luis" };

let app: FastifyInstance;
let almacen: Almacen;
let correosIT: string | undefined;

/** Da de alta un equipo por la API de «equipos», que es quien lo guarda. */
async function crearEquipo(nombre: string): Promise<{ id: string }> {
  const respuesta = await app.inject({
    method: "POST",
    url: "/api/equipos",
    headers: { authorization: "Bearer ana" },
    payload: { nombre },
  });
  return respuesta.json<{ id: string }>();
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

describe("GET /api/equipos", () => {
  it("con sesión devuelve 200 con los equipos, disponibles si no tienen estado", async () => {
    const equipo = await crearEquipo("Portátil 07");
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id: equipo.id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("enseña la persona y la fecha de un equipo reservado", async () => {
    const equipo = await crearEquipo("Proyector 02");
    await almacen.transaccion((tx) => {
      tx.guardar("estadosEquipo", equipo.id, { estado: "reservado", persona: ANA.email, devolucion: "2099-11-20" });
      return Promise.resolve();
    });
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(respuesta.json()).toEqual([
      { id: equipo.id, nombre: "Proyector 02", estado: "reservado", persona: ANA.email, devolucion: "2099-11-20" },
    ]);
  });

  it("enseña un equipo disponible sin persona ni devolución junto a uno prestado con ambas", async () => {
    const portatil = await crearEquipo("Portátil 07");
    const proyector = await crearEquipo("Proyector 02");
    await almacen.transaccion((tx) => {
      tx.guardar("estadosEquipo", proyector.id, { estado: "prestado", persona: ANA.email, devolucion: "2099-12-20" });
      return Promise.resolve();
    });
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer ana" } });
    expect(respuesta.statusCode).toBe(200);
    const equipos = respuesta.json<Record<string, unknown>[]>();
    expect(equipos).toHaveLength(2);
    expect(equipos).toContainEqual({ id: portatil.id, nombre: "Portátil 07", estado: "disponible" });
    expect(equipos).toContainEqual({ id: proyector.id, nombre: "Proyector 02", estado: "prestado", persona: ANA.email, devolucion: "2099-12-20" });
  });

  it("sin token recibe 401 «Inicia sesión con Google.»", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
