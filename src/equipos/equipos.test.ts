import { afterEach, beforeEach, describe, expect, it } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";

const IT = { email: "IT@Empresa.com", nombre: "IT" };
const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };

let app: FastifyInstance;
let correosIT: string | undefined;
const almacen = almacenEnMemoria();

beforeEach(async () => {
  correosIT = process.env["CORREOS_IT"];
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    request.persona = request.headers.authorization === "Bearer it" ? IT : request.headers.authorization === "Bearer ana" ? ANA : null;
    hecho();
  });
  await app.register(rutas, { almacen });
});

afterEach(async () => {
  if (correosIT === undefined) delete process.env["CORREOS_IT"];
  else process.env["CORREOS_IT"] = correosIT;
  await app.close();
});

const alta = (token: string, nombre: unknown) =>
  app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: `Bearer ${token}` }, payload: { nombre } });

describe("POST /api/equipos", () => {
  it("una cuenta de CORREOS_IT, con otras mayúsculas, da de alta el equipo con 201", async () => {
    process.env["CORREOS_IT"] = "it@empresa.com,inventario@empresa.com";
    const respuesta = await alta("it", "Portátil 07");
    expect(respuesta.statusCode).toBe(201);
    const cuerpo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(cuerpo).toMatchObject({ nombre: "Portátil 07", estado: "disponible" });
    expect((await obtenerEquipo(almacen, cuerpo.id))?.nombre).toBe("Portátil 07");
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("una empleada que no es de CORREOS_IT recibe 403 y no se crea nada", async () => {
    process.env["CORREOS_IT"] = "it@empresa.com";
    const antes = (await listarEquipos(almacen)).length;
    const respuesta = await alta("ana", "Portátil 08");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toHaveLength(antes);
  });

  it("sin CORREOS_IT nadie puede dar de alta equipos", async () => {
    delete process.env["CORREOS_IT"];
    expect((await alta("it", "Portátil 09")).statusCode).toBe(403);
  });

  it("IT sin nombre recibe 400 «Falta el nombre del equipo»", async () => {
    process.env["CORREOS_IT"] = "it@empresa.com";
    const respuesta = await alta("it", "   ");
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
  });

  it("un nombre repetido, aunque cambien mayúsculas o espacios, recibe 409", async () => {
    process.env["CORREOS_IT"] = "it@empresa.com";
    expect((await alta("it", "Proyector 02")).statusCode).toBe(201);
    const respuesta = await alta("it", "  proyector   02 ");
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });
});
