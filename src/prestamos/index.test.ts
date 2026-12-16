// Las rutas del contexto con un servidor Fastify mínimo: la persona sale de la cabecera, como si el servidor de la
// aplicación ya hubiera verificado su token de Google. Las de equipos van también, para dar de alta los equipos.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Fastify, { type FastifyInstance } from "fastify";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasDeEquipos } from "../equipos/index.js";
import { rutas } from "./index.js";
import { SITUACIONES, type Situacion } from "./prestamos.js";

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
  await app.register(rutasDeEquipos, { almacen });
  await app.register(rutas, { almacen });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

async function alta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: { "x-correo": MARTA }, payload: { nombre } });
  expect(respuesta.statusCode).toBe(201);
  return respuesta.json<{ id: string }>().id;
}

function lista(correo?: string) {
  return app.inject({ method: "GET", url: "/api/equipos", headers: correo ? { "x-correo": correo } : {} });
}

describe("GET /api/equipos", () => {
  it("HU-EQU-02: el empleado ve «Portátil 07» con su id y el estado disponible, sin persona ni devolucion", async () => {
    const id = await alta("Portátil 07");
    const respuesta = await lista(LUIS);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("HU-EQU-02: sin sesión iniciada recibe 401 «Inicia sesión con Google.» y no ve «Portátil 07»", async () => {
    await alta("Portátil 07");
    const respuesta = await lista();
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(respuesta.body).not.toContain("Portátil 07");
  });

  it("sin equipos da una lista vacía", async () => {
    const respuesta = await lista(LUIS);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("un equipo con préstamo activo lleva su estado, la persona y la devolución; uno devuelto, ninguno", async () => {
    const portatil = await alta("Portátil 07");
    const monitor = await alta("Monitor 12");
    await almacen.guardar(SITUACIONES, portatil, {
      equipoId: portatil,
      ultimoNumero: 1,
      prestamoActivo: { numero: 1, persona: LUIS, devolucion: "2099-11-20", estado: "reservado" },
    } satisfies Situacion);
    await almacen.guardar(SITUACIONES, monitor, { equipoId: monitor, ultimoNumero: 1, prestamoActivo: null } satisfies Situacion);
    const respuesta = await lista(LUIS);
    expect(respuesta.json()).toEqual([
      { id: monitor, nombre: "Monitor 12", estado: "disponible" },
      { id: portatil, nombre: "Portátil 07", estado: "reservado", persona: LUIS, devolucion: "2099-11-20" },
    ]);
  });
});
