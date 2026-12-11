import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";
import { crearEquipo, esCuentaDeIt, normalizarNombre } from "./equipos.js";

const IT = "it@empresa.com";
const ANA = "ana.perez@empresa.com";

describe("normalizarNombre y esCuentaDeIt", () => {
  it("dos nombres son el mismo si solo cambian mayúsculas o espacios en los extremos", () => {
    expect(normalizarNombre(" portátil 07 ")).toBe(normalizarNombre("Portátil 07"));
  });

  it("una cuenta de IT está en CORREOS_IT sin distinguir mayúsculas", () => {
    expect(esCuentaDeIt("IT@Empresa.com", "it@empresa.com, inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIt(ANA, "it@empresa.com,inventario@empresa.com")).toBe(false);
    expect(esCuentaDeIt(IT, undefined)).toBe(false);
    expect(esCuentaDeIt("", ",")).toBe(false);
  });
});

describe("crearEquipo", () => {
  let almacen: Almacen;
  beforeEach(() => {
    almacen = almacenEnMemoria();
  });

  it("da de alta un equipo disponible, con el nombre sin espacios en los extremos", async () => {
    const equipo = await crearEquipo(almacen, " Portátil 07 ");
    expect(equipo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(await obtenerEquipo(almacen, equipo.id)).toEqual({ id: equipo.id, nombre: "Portátil 07" });
  });

  it("dos altas simultáneas del mismo nombre: una sale bien y la otra recibe 409", async () => {
    const resultados = await Promise.allSettled([crearEquipo(almacen, "Portátil 07"), crearEquipo(almacen, "PORTÁTIL 07")]);
    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(resultados.filter((r) => r.status === "rejected").map((r) => (r.reason as Error).message)).toEqual([
      "Ya hay un equipo con ese nombre",
    ]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("listarEquipos devuelve los equipos por nombre y obtenerEquipo, undefined si no existe", async () => {
    await crearEquipo(almacen, "Monitor 03");
    await crearEquipo(almacen, "Cámara 01");
    expect((await listarEquipos(almacen)).map((e) => e.nombre)).toEqual(["Cámara 01", "Monitor 03"]);
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    expect(await obtenerEquipo(almacen, "")).toBeUndefined();
  });
});

describe("POST /api/equipos", () => {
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
    await app.register(rutas, { almacen });
  });

  afterEach(async () => {
    vi.unstubAllEnvs();
    await app.close();
  });

  const alta = (cuerpo: unknown, email = IT) =>
    app.inject({ method: "POST", url: "/api/equipos", headers: { "x-email": email }, payload: cuerpo as object });

  it("criterio 1: IT da de alta «Portátil 07» y recibe 201 con el equipo disponible", async () => {
    const respuesta = await alta({ nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
  });

  it("criterio 2: con «Portátil 07» ya dado de alta, « portátil 07 » recibe 409", async () => {
    expect((await alta({ nombre: "Portátil 07" })).statusCode).toBe(201);
    const respuesta = await alta({ nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
  });

  it("criterio 3: con el nombre vacío recibe 400", async () => {
    for (const cuerpo of [{ nombre: "" }, { nombre: "   " }, {}, { nombre: 7 }]) {
      const respuesta = await alta(cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("una cuenta de IT con otras mayúsculas también da de alta", async () => {
    expect((await alta({ nombre: "Monitor 03" }, "IT@Empresa.com")).statusCode).toBe(201);
  });

  it("una cuenta que no es de IT recibe 403 y no se da de alta nada", async () => {
    const respuesta = await alta({ nombre: "Portátil 07" }, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie da de alta equipos", async () => {
    vi.stubEnv("CORREOS_IT", "");
    expect((await alta({ nombre: "Portátil 07" })).statusCode).toBe(403);
  });
});
