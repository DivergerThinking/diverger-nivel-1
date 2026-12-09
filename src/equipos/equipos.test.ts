import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { darDeAltaEquipo, esCuentaDeIt, normalizarNombre } from "./equipos.js";
import { listarEquipos, obtenerEquipo, rutas } from "./index.js";

const IT = { email: "tecnico@empresa.com", nombre: "Técnico" };
const ANA = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS: Record<string, typeof IT> = { "token-it": IT, "token-ana": ANA };

let app: FastifyInstance;
let almacen: Almacen;

/** Un servidor con solo este contexto; la persona sale del token, como hace app/server.ts tras verificarlo. */
async function servidor(): Promise<FastifyInstance> {
  const instancia = Fastify();
  instancia.decorateRequest("persona", null);
  instancia.addHook("onRequest", (request, _reply, hecho) => {
    const token = /^Bearer (\S+)$/.exec(request.headers.authorization ?? "")?.[1] ?? "";
    request.persona = PERSONAS[token] ?? null;
    hecho();
  });
  await instancia.register(rutas, { almacen });
  return instancia;
}

function alta(token: string, cuerpo: unknown) {
  return app.inject({ method: "POST", url: "/api/equipos", headers: { authorization: `Bearer ${token}` }, payload: cuerpo as object });
}

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "otra@empresa.com, Tecnico@Empresa.com");
  almacen = almacenEnMemoria();
  app = await servidor();
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

describe("POST /api/equipos (HU-PRE-01)", () => {
  it("un técnico de IT da de alta el «Portátil 07» y recibe 201 con id, nombre y estado disponible", async () => {
    const respuesta = await alta("token-it", { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const equipo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(equipo).toEqual({ id: expect.any(String) as string, nombre: "Portátil 07", estado: "disponible" });
    expect(equipo.id).not.toBe("");
    expect(await obtenerEquipo(almacen, equipo.id)).toEqual({ id: equipo.id, nombre: "Portátil 07" });
  });

  it("con el «Portátil 07» ya dado de alta, « portátil 07 » recibe 409 «Ya hay un equipo con ese nombre»", async () => {
    expect((await alta("token-it", { nombre: "Portátil 07" })).statusCode).toBe(201);
    const respuesta = await alta("token-it", { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("con el nombre vacío recibe 400 «Falta el nombre del equipo»", async () => {
    const respuesta = await alta("token-it", { nombre: "" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
  });

  it("sin nombre, con solo espacios o con un nombre que no es texto recibe 400 «Falta el nombre del equipo»", async () => {
    for (const cuerpo of [{}, { nombre: "   " }, { nombre: 7 }]) {
      const respuesta = await alta("token-it", cuerpo);
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("la empleada ana.perez@empresa.com, que no está en CORREOS_IT, recibe 403 «Solo IT puede hacer esto.» y no se crea el equipo", async () => {
    const respuesta = await alta("token-ana", { nombre: "Monitor 03" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta("token-it", { nombre: "Monitor 03" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });
});

describe("darDeAltaEquipo", () => {
  it("de dos altas a la vez con el mismo nombre, una sale bien y la otra recibe 409 (ADR 0003)", async () => {
    const resultados = await Promise.all([darDeAltaEquipo(almacen, { nombre: "Portátil 07" }), darDeAltaEquipo(almacen, { nombre: "PORTÁTIL 07 " })]);
    expect(resultados.map((r) => r.tipo).sort((a, b) => a.localeCompare(b))).toEqual(["creado", "error"]);
    expect(resultados.find((r) => r.tipo === "error")).toEqual({ tipo: "error", status: 409, error: "Ya hay un equipo con ese nombre" });
    expect(await listarEquipos(almacen)).toHaveLength(1);
  });

  it("guarda el nombre sin los espacios del principio ni del final", async () => {
    const resultado = await darDeAltaEquipo(almacen, { nombre: "  Monitor 03 " });
    expect(resultado).toMatchObject({ tipo: "creado", equipo: { nombre: "Monitor 03", estado: "disponible" } });
  });
});

describe("listarEquipos y obtenerEquipo (los usa prestamos)", () => {
  it("listarEquipos da todos los equipos con su id y su nombre; sin equipos, una lista vacía", async () => {
    expect(await listarEquipos(almacen)).toEqual([]);
    const proyector = await darDeAltaEquipo(almacen, { nombre: "Proyector 02" });
    const portatil = await darDeAltaEquipo(almacen, { nombre: "Portátil 07" });
    if (proyector.tipo !== "creado" || portatil.tipo !== "creado") throw new Error("El alta tenía que salir bien");
    expect(await listarEquipos(almacen)).toEqual([
      { id: portatil.equipo.id, nombre: "Portátil 07" },
      { id: proyector.equipo.id, nombre: "Proyector 02" },
    ]);
  });

  it("obtenerEquipo da el equipo por su id, o undefined si no existe, también dentro de una transacción", async () => {
    const monitor = await darDeAltaEquipo(almacen, { nombre: "Monitor 03" });
    if (monitor.tipo !== "creado") throw new Error("El alta tenía que salir bien");
    const { id } = monitor.equipo;
    expect(await obtenerEquipo(almacen, id)).toEqual({ id, nombre: "Monitor 03" });
    expect(await obtenerEquipo(almacen, "no-existe")).toBeUndefined();
    expect(await almacen.transaccion((tx) => obtenerEquipo(tx, id))).toEqual({ id, nombre: "Monitor 03" });
  });
});

describe("reglas del nombre y de las cuentas de IT", () => {
  it("normaliza el nombre sin espacios extremos y en minúsculas", () => {
    expect(normalizarNombre(" Portátil 07 ")).toBe("portátil 07");
  });

  it("una cuenta es de IT si su correo está en CORREOS_IT, sin distinguir mayúsculas", () => {
    expect(esCuentaDeIt("TECNICO@empresa.com", "otra@empresa.com,tecnico@empresa.com")).toBe(true);
    expect(esCuentaDeIt("ana.perez@empresa.com", "tecnico@empresa.com")).toBe(false);
    expect(esCuentaDeIt("", "tecnico@empresa.com,")).toBe(false);
    expect(esCuentaDeIt("tecnico@empresa.com", undefined)).toBe(false);
  });
});
