// Las rutas del contexto con un servidor Fastify mínimo: la persona sale de la cabecera, como si el servidor de la
// aplicación ya hubiera verificado su token de Google.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { listarEquipos, rutas } from "./index.js";

const MARTA = "marta.ruiz@empresa.com";
const LUIS = "luis.gomez@empresa.com";

let app: FastifyInstance;
let almacen: Almacen;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", MARTA);
  almacen = almacenEnMemoria();
  app = Fastify();
  app.decorateRequest("persona", null);
  app.addHook("onRequest", (request, _reply, hecho) => {
    const email = request.headers["x-correo"];
    request.persona = typeof email === "string" ? ({ email, nombre: email } satisfies Persona) : null;
    hecho();
  });
  await app.register(rutas, { almacen });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

function alta(correo: string, cuerpo?: unknown) {
  return app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": correo }, ...(cuerpo === undefined ? {} : { payload: cuerpo as object }) });
}

describe("POST /api/equipos", () => {
  it("la responsable de IT da de alta «Portátil 07»: 201 con id, nombre y estado disponible", async () => {
    const respuesta = await alta(MARTA, { nombre: "Portátil 07" });
    expect(respuesta.statusCode).toBe(201);
    const equipo = respuesta.json<{ id: string; nombre: string; estado: string }>();
    expect(equipo).toEqual({ id: equipo.id, nombre: "Portátil 07", estado: "disponible" });
    expect(equipo.id).not.toBe("");
  });

  it("« portátil 07 » repetido: 409 y sigue habiendo un solo «Portátil 07»", async () => {
    await alta(MARTA, { nombre: "Portátil 07" });
    const respuesta = await alta(MARTA, { nombre: " portátil 07 " });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "Ya hay un equipo con ese nombre" });
    expect((await listarEquipos(almacen)).map((e) => e.nombre)).toEqual(["Portátil 07"]);
  });

  it("con el nombre vacío: 400 y no se crea ningún equipo", async () => {
    const respuesta = await alta(MARTA, { nombre: "" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("con {}: 400 y no se crea ningún equipo", async () => {
    const respuesta = await alta(MARTA, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("sin cuerpo, con un JSON vacío o mal formado, o con otro tipo de contenido: 400 «Falta el nombre del equipo»", async () => {
    const peticiones = [
      alta(MARTA),
      app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": MARTA, "content-type": "application/json" }, payload: "" }),
      app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": MARTA, "content-type": "application/json" }, payload: "{mal" }),
      app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": MARTA, "content-type": "text/plain" }, payload: "Portátil 07" }),
    ];
    for (const respuesta of await Promise.all(peticiones)) {
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "Falta el nombre del equipo" });
    }
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("el empleado que no es de IT da de alta «Portátil 09»: 403 y el equipo no se crea", async () => {
    const respuesta = await alta(LUIS, { nombre: "Portátil 09" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await listarEquipos(almacen)).toEqual([]);
  });

  it("el permiso se comprueba antes que los datos: el empleado recibe 403 también con un cuerpo no válido", async () => {
    const sinNombre = await alta(LUIS, {});
    const malFormado = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": LUIS, "content-type": "application/json" }, payload: "{mal" });
    for (const respuesta of [sinNombre, malFormado]) {
      expect(respuesta.statusCode).toBe(403);
      expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    }
  });

  it("la cuenta de IT se reconoce sin distinguir mayúsculas", async () => {
    vi.stubEnv("CORREOS_IT", "Marta.Ruiz@empresa.com");
    const respuesta = await alta(MARTA, { nombre: "Proyector 03" });
    expect(respuesta.statusCode).toBe(201);
  });

  it("HU-ACC-02: con varias cuentas en CORREOS_IT, la segunda da de alta «Monitor 12»: 201 disponible", async () => {
    vi.stubEnv("CORREOS_IT", "marta.ruiz@empresa.com,pablo.gil@empresa.com");
    const respuesta = await alta("pablo.gil@empresa.com", { nombre: "Monitor 12" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ nombre: "Monitor 12", estado: "disponible" });
  });

  it("HU-ACC-02: «Marta.Ruiz@empresa.com» en CORREOS_IT deja a «marta.ruiz@empresa.com» dar de alta «Proyector 03»", async () => {
    vi.stubEnv("CORREOS_IT", "Marta.Ruiz@empresa.com");
    const respuesta = await alta("marta.ruiz@empresa.com", { nombre: "Proyector 03" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toMatchObject({ nombre: "Proyector 03", estado: "disponible" });
  });

  it("HU-ACC-02: una cuenta fuera de CORREOS_IT da de alta «Portátil 08»: 403 y no aparece en la lista", async () => {
    vi.stubEnv("CORREOS_IT", "marta.ruiz@empresa.com");
    const respuesta = await alta(LUIS, { nombre: "Portátil 08" });
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect((await listarEquipos(almacen)).map((e) => e.nombre)).not.toContain("Portátil 08");
  });

  it("sin CORREOS_IT nadie es de IT", async () => {
    vi.stubEnv("CORREOS_IT", "");
    const respuesta = await alta(MARTA, { nombre: "Monitor 12" });
    expect(respuesta.statusCode).toBe(403);
    expect(await listarEquipos(almacen)).toEqual([]);
  });
});
