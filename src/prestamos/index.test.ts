import { describe, expect, it } from "vitest";
import { crearServidor } from "../../app/server.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import type { Persona } from "../../lib/auth.js";
import { rutas } from "./index.js";

const EMPLEADA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS = new Map<string, Persona>([["token-de-ana", EMPLEADA]]);

async function servidor(almacen: Almacen = almacenEnMemoria()) {
  return crearServidor({
    googleClientId: "cliente-de-prueba",
    verificarToken: (token) => Promise.resolve(PERSONAS.get(token) ?? null),
    almacen,
    contextos: [rutas],
    logger: false,
  });
}

/** El cuerpo de la respuesta, sin dar por bueno su formato. */
function cuerpoDe(respuesta: { body: string }): unknown {
  return JSON.parse(respuesta.body);
}

describe("GET /api/equipos", () => {
  it("responde 200 con los equipos y su estado a una persona con sesión", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("equipos", "eq-2", { id: "eq-2", nombre: "Monitor 02" });
    await almacen.guardar("prestamos_equipos", "eq-2", {
      estado: "prestado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos", headers: { authorization: "Bearer token-de-ana" } });
    expect(respuesta.statusCode).toBe(200);
    expect(cuerpoDe(respuesta)).toEqual([
      { id: "eq-1", nombre: "Portátil 07", estado: "disponible" },
      { id: "eq-2", nombre: "Monitor 02", estado: "prestado", persona: "luis.gomez@empresa.com", devolucion: "2099-11-20" },
    ]);
  });

  it("responde 401 con «Inicia sesión con Google.» sin token de identidad", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "GET", url: "/api/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });

  it("responde 401 también con la ruta codificada /%61pi/equipos, que el router resuelve igual", async () => {
    const app = await servidor();
    const respuesta = await app.inject({ method: "GET", url: "/%61pi/equipos" });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});

describe("POST /api/equipos/{id}/solicitud", () => {
  const CABECERAS = { authorization: "Bearer token-de-ana" };

  it("responde 201 con el equipo reservado a nombre de la empleada con sesión", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(201);
    expect(cuerpoDe(respuesta)).toEqual({
      id: "eq-1",
      nombre: "Portátil 07",
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("responde 409 «El equipo no está disponible» si el equipo ya está reservado", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    await almacen.guardar("prestamos_equipos", "eq-1", {
      estado: "reservado",
      persona: "luis.gomez@empresa.com",
      devolucion: "2099-11-20",
    });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(409);
    expect(cuerpoDe(respuesta)).toEqual({ error: "El equipo no está disponible" });
  });

  it("responde 404 «No existe el equipo» si no existe", async () => {
    const app = await servidor();
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/no-existe/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(404);
    expect(cuerpoDe(respuesta)).toEqual({ error: "No existe el equipo" });
  });

  it("responde 400 «Falta la fecha de devolución» si no la trae", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({ method: "POST", url: "/api/equipos/eq-1/solicitud", headers: CABECERAS, payload: {} });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("responde 400 «La fecha de devolución no es válida» si la fecha no existe en el calendario", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2099-02-30" },
    });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("responde 400 «La fecha de devolución ya ha pasado» si la fecha es anterior a hoy", async () => {
    const almacen = almacenEnMemoria();
    await almacen.guardar("equipos", "eq-1", { id: "eq-1", nombre: "Portátil 07" });
    const app = await servidor(almacen);
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      headers: CABECERAS,
      payload: { devolucion: "2020-11-20" },
    });
    expect(respuesta.statusCode).toBe(400);
    expect(cuerpoDe(respuesta)).toEqual({ error: "La fecha de devolución ya ha pasado" });
  });

  it("responde 401 «Inicia sesión con Google.» sin token de identidad", async () => {
    const app = await servidor();
    const respuesta = await app.inject({
      method: "POST",
      url: "/api/equipos/eq-1/solicitud",
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(401);
    expect(cuerpoDe(respuesta)).toEqual({ error: "Inicia sesión con Google." });
  });
});
