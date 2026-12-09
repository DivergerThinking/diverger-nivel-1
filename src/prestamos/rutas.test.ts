import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import { rutas } from "./rutas.js";

const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const EMPLEADO: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": EMPLEADO };
const verificarToken = (token: string) => Promise.resolve(PERSONAS[token] ?? null);

let almacen: Almacen;
let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", IT.email);
  almacen = almacenEnMemoria();
  app = await crearServidor({ googleClientId: "cliente", verificarToken, almacen, contextos: [rutasEquipos, rutas] });
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await app.close();
});

const con = (token: string) => ({ authorization: `Bearer ${token}` });

async function darDeAlta(nombre: string): Promise<string> {
  const respuesta = await app.inject({ method: "POST", url: "/api/equipos", headers: con("token-it"), payload: { nombre } });
  return respuesta.json<{ id: string }>().id;
}

describe("GET /api/equipos", () => {
  it("lista a quien ha iniciado sesión los equipos, disponibles si no tienen préstamo", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("enseña la persona y la fecha de devolución de un equipo prestado", async () => {
    const id = await darDeAlta("Proyector 02");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-luis") });
    expect(respuesta.json()).toEqual([
      { id, nombre: "Proyector 02", estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("responde 200 con una lista vacía si no hay equipos dados de alta", async () => {
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-luis") });
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("responde 401 sin token y con un token que no es de Google", async () => {
    const sinToken = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(sinToken.statusCode).toBe(401);
    expect(sinToken.json()).toEqual({ error: "Inicia sesión con Google." });
    const malo = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-malo") });
    expect(malo.statusCode).toBe(401);
    expect(malo.json()).toEqual({ error: "Inicia sesión con Google." });
  });
});
