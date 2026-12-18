import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { esCuentaDeIT, normalizarNombre } from "./equipos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";

const IT = "it@empresa.com";
const ANA = "ana.lopez@empresa.com";

let almacen: Almacen;
let app: FastifyInstance;

/** Un servidor con las rutas del contexto; la persona sale de la cabecera x-correo, como si ya hubiera iniciado sesión. */
async function servidor(): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    const email = request.headers["x-correo"];
    if (typeof email === "string") request.persona = { email, nombre: email };
    hecho();
  });
  await instancia.register(rutas, { almacen });
  return instancia;
}

const alta = (cuerpo: unknown, correo = IT) =>
  app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": correo }, payload: cuerpo as object });

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
  almacen = almacenEnMemoria();
  app = await servidor();
});

afterEach(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

describe("POST /api/equipos (HU-INV-01)", () => {
  it("da de alta un equipo disponible con su nombre", async () => {
    const respuesta = await alta({ nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ nombre: "Portátil 07", estado: "disponible" });
    expect(typeof respuesta.json<{ id: string }>().id).toBe("string");
  });

  it("rechaza un nombre que solo cambia en mayúsculas o espacios en los extremos con 409", async () => {
    await alta({ nombre: "Portátil 07" });
    const respuesta = await alta({ nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("con dos altas del mismo nombre a la vez, solo una sale bien", async () => {
    const respuestas = await Promise.all([alta({ nombre: "Monitor 03" }), alta({ nombre: "monitor 03" })]);
    expect(respuestas.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it.each([[{ nombre: "" }], [{ nombre: "   " }], [{}]])("rechaza el nombre vacío o ausente con 400 (%j)", async (cuerpo) => {
    const respuesta = await alta(cuerpo);
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
  });

  it("responde 403 a una cuenta que no es de IT y no da de alta nada", async () => {
    const respuesta = await alta({ nombre: "Portátil 07" }, ANA);
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("reconoce la cuenta de IT sin distinguir mayúsculas", async () => {
    expect((await alta({ nombre: "Proyector 02" }, "IT@Empresa.com")).statusCode).toBe(201);
  });
});

describe("lo que exporta el contexto a prestamos", () => {
  it("listarEquipos devuelve los equipos con su id y su nombre, por nombre", async () => {
    const monitor = (await alta({ nombre: "Monitor 03" })).json<{ id: string }>();
    const portatil = (await alta({ nombre: "Portátil 07" })).json<{ id: string }>();
    expect(await listarEquipos(almacen)).toEqual([
      { id: monitor.id, nombre: "Monitor 03" },
      { id: portatil.id, nombre: "Portátil 07" },
    ]);
  });

  it("obtenerEquipo devuelve el equipo, o undefined si no existe", async () => {
    const { id } = (await alta({ nombre: "Portátil 07" })).json<{ id: string }>();
    expect(await obtenerEquipo(almacen, id)).toEqual({ id, nombre: "Portátil 07" });
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
  });
});

describe("reglas del equipo", () => {
  it("normaliza el nombre sin espacios en los extremos y en minúsculas", () => {
    expect(normalizarNombre("  Portátil 07 ")).toBe("portátil 07");
  });

  it("una cuenta es de IT solo si está en CORREOS_IT", () => {
    expect(esCuentaDeIT("Inventario@empresa.com", " it@empresa.com , inventario@empresa.com")).toBe(true);
    expect(esCuentaDeIT(ANA, "it@empresa.com")).toBe(false);
    expect(esCuentaDeIT(IT, undefined)).toBe(false);
  });
});
