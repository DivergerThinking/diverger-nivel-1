import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import type { PrestamoActivo } from "./prestamos.js";
import { rutas } from "./rutas.js";

// Criterios de HU-MOS-02 sobre las rutas reales del contexto: IT apunta la devolución de un equipo prestado.
const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const EMPLEADO: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": EMPLEADO };
const verificarToken = (token: string) => Promise.resolve(PERSONAS[token] ?? null);

let almacen: Almacen;
let app: FastifyInstance;

beforeEach(async () => {
  vi.stubEnv("CORREOS_IT", "it@empresa.com,inventario@empresa.com");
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

async function prestamoDe(id: string): Promise<PrestamoActivo | undefined> {
  return almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id);
}

function devolver(id: string, token = "token-it") {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/devolucion`, headers: con(token) });
}

describe("POST /api/equipos/{id}/devolucion", () => {
  it("apunta la devolución del equipo prestado: vuelve a estar disponible, sin persona ni fecha (criterio 1)", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({ id, nombre: "Portátil 07", estado: "disponible" });
    expect(await prestamoDe(id)).toBeUndefined();
    const equipos = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-it") });
    expect(equipos.json()).toEqual([{ id, nombre: "Portátil 07", estado: "disponible" }]);
  });

  it("responde 409 si el equipo está reservado, y sigue reservado a su nombre (criterio 2)", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "reservado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
    expect(await prestamoDe(id)).toMatchObject({ estado: "reservado", persona: "luis.garcia@empresa.com" });
  });

  it("responde 409 si el equipo está disponible, sin préstamo que apuntar", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await devolver(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está prestado" });
  });

  it("responde 404 si no existe el equipo (criterio 3)", async () => {
    const respuesta = await devolver("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("tras apuntar la devolución, el equipo se puede prestar otra vez", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    await devolver(id);
    const prestamo = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/prestamo`,
      headers: con("token-it"),
      payload: { persona: "luis.garcia@empresa.com", devolucion: "2099-11-20" },
    });
    expect(prestamo.statusCode).toBe(201);
  });

  it("a un empleado responde 403 y el equipo sigue prestado", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await devolver(id, "token-luis");
    expect(respuesta.statusCode).toBe(403);
    expect(respuesta.json()).toEqual({ error: "Solo IT puede hacer esto." });
    expect(await prestamoDe(id)).toMatchObject({ estado: "prestado" });
  });
});
