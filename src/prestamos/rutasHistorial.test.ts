import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import { rutas } from "./rutas.js";

// Criterios de HU-SEG-02 sobre las rutas reales del contexto: el historial de un equipo, del más reciente al más antiguo.
const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const LUIS: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
const ANA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": LUIS, "token-ana": ANA };
const verificarToken = (token: string) => Promise.resolve(PERSONAS[token] ?? null);

let almacen: Almacen;
let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com");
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

function prestarEnMostrador(id: string, persona: string, devolucion: string) {
  return app.inject({
    method: "POST",
    url: `/api/equipos/${id}/prestamo`,
    headers: con("token-it"),
    payload: { persona, devolucion },
  });
}

function solicitar(id: string, token: string, devolucion: string) {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: con(token), payload: { devolucion } });
}

function historial(id: string, token = "token-it") {
  return app.inject({ method: "GET", url: `/api/equipos/${id}/historial`, headers: con(token) });
}

describe("GET /api/equipos/{id}/historial", () => {
  it("enseña primero el préstamo reservado a luis y después el devuelto por ana (criterio 1)", async () => {
    const id = await darDeAlta("Portátil 07");
    await prestarEnMostrador(id, "ana.perez@empresa.com", "2099-11-20");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: con("token-it") });
    await solicitar(id, "token-luis", "2099-12-01");

    const respuesta = await historial(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([
      { persona: "luis.garcia@empresa.com", devolucion: "2099-12-01", estado: "reservado" },
      { persona: "ana.perez@empresa.com", devolucion: "2099-11-20", estado: "devuelto" },
    ]);
  });

  it("cambia la misma entrada al entregar: la solicitud pasa a prestado, sin crear otra", async () => {
    const id = await darDeAlta("Portátil 07");
    await solicitar(id, "token-luis", "2099-12-01");
    await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: con("token-it") });

    const respuesta = await historial(id);
    expect(respuesta.json()).toEqual([{ persona: "luis.garcia@empresa.com", devolucion: "2099-12-01", estado: "prestado" }]);
  });

  it("no mezcla los préstamos de otro equipo", async () => {
    const portatil = await darDeAlta("Portátil 07");
    const monitor = await darDeAlta("Monitor 03");
    await solicitar(monitor, "token-luis", "2099-12-01");

    const respuesta = await historial(portatil);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual([]);
  });

  it("responde 404 con el mensaje de la API si el equipo no existe (criterio 2)", async () => {
    const respuesta = await historial("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("responde 403 a un empleado y no enseña el historial", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await historial(id, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
  });
});
