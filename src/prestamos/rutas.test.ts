import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import type { PrestamoActivo } from "./prestamos.js";
import { rutas } from "./rutas.js";

const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const EMPLEADO: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
const OTRA_EMPLEADA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": EMPLEADO, "token-ana": OTRA_EMPLEADA };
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

describe("POST /api/equipos/{id}/solicitud", () => {
  const pedir = (id: string, payload: object, token = "token-luis") =>
    app.inject({ method: "POST", url: `/api/equipos/${id}/solicitud`, headers: con(token), payload });

  it("reserva el equipo disponible a nombre de quien lo pide, con su fecha de devolución", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await pedir(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Portátil 07",
      estado: "reservado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({
      estado: "reservado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("responde 409 y no cambia la reserva si el equipo ya está reservado o prestado", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "reservado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await pedir(id, { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({
      persona: "ana.perez@empresa.com",
    });
  });

  it("responde 404 si no existe el equipo", async () => {
    const respuesta = await pedir("no-existe", { devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("responde 400 con el mensaje de la API si falta la fecha", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await pedir(id, {});
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "Falta la fecha de devolución" });
  });

  it("responde 400 si la fecha no existe, aunque tenga la forma", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await pedir(id, { devolucion: "2099-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
  });

  it("responde 400 si la fecha de devolución ya ha pasado", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await pedir(id, { devolucion: "2020-11-20" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    expect(await almacen.obtener("prestamos_prestamosActivos", id)).toBeUndefined();
  });

  describe("con el día de hoy fijado en Madrid", () => {
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("acepta la fecha de hoy y reserva el equipo con ella", async () => {
      vi.setSystemTime(new Date("2026-12-09T10:00:00Z"));
      const id = await darDeAlta("Portátil 07");
      const respuesta = await pedir(id, { devolucion: "2026-12-09" });
      expect(respuesta.statusCode).toBe(201);
      expect(respuesta.json()).toMatchObject({ estado: "reservado", devolucion: "2026-12-09" });
    });

    it("rechaza el día anterior a hoy", async () => {
      vi.setSystemTime(new Date("2026-12-09T10:00:00Z"));
      const id = await darDeAlta("Portátil 07");
      const respuesta = await pedir(id, { devolucion: "2026-12-08" });
      expect(respuesta.statusCode).toBe(400);
      expect(respuesta.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    });

    it("cuenta el día con la hora de Madrid, no la de UTC", async () => {
      // 2026-12-08 23:30 UTC son las 00:30 del 9 de diciembre en Madrid: ya es hoy el 9.
      vi.setSystemTime(new Date("2026-12-08T23:30:00Z"));
      const id = await darDeAlta("Portátil 07");
      expect((await pedir(id, { devolucion: "2026-12-09" })).statusCode).toBe(201);
      const otroId = await darDeAlta("Monitor 03");
      const pasada = await pedir(otroId, { devolucion: "2026-12-08" });
      expect(pasada.statusCode).toBe(400);
      expect(pasada.json()).toEqual({ error: "La fecha de devolución ya ha pasado" });
    });
  });

  it("responde 401 sin token y no reserva nada", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      payload: { devolucion: "2099-11-20" },
    });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await almacen.obtener("prestamos_prestamosActivos", id)).toBeUndefined();
  });

  it("con dos peticiones a la vez, una reserva el equipo y la otra recibe 409", async () => {
    const id = await darDeAlta("Portátil 07");
    const [primera, segunda] = await Promise.all([
      pedir(id, { devolucion: "2099-11-20" }, "token-luis"),
      pedir(id, { devolucion: "2099-11-20" }, "token-ana"),
    ]);
    expect([primera.statusCode, segunda.statusCode].sort()).toEqual([201, 409]);
    const perdedora = primera.statusCode === 409 ? primera : segunda;
    expect(perdedora.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({
      devolucion: "2099-11-20",
    });
    const equipos = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-luis") });
    const ganadora = primera.statusCode === 201 ? primera : segunda;
    expect(equipos.json()).toEqual([
      expect.objectContaining({ id, estado: "reservado", persona: ganadora.json<{ persona: string }>().persona }),
    ]);
  });
});

describe("POST /api/equipos/{id}/entrega", () => {
  const entregar = (id: string) => app.inject({ method: "POST", url: `/api/equipos/${id}/entrega`, headers: con("token-it") });

  it("pasa el equipo reservado a prestado con la misma persona y fecha de devolución", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "reservado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(200);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Portátil 07",
      estado: "prestado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({
      estado: "prestado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
  });

  it("responde 409 y no cambia nada si el equipo está disponible", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await almacen.obtener("prestamos_prestamosActivos", id)).toBeUndefined();
  });

  it("responde 409 y no cambia nada si el equipo ya está prestado", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await entregar(id);
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está reservado" });
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({ estado: "prestado" });
  });

  it("responde 404 si no existe el equipo", async () => {
    const respuesta = await entregar("no-existe");
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("responde 401 sin token y no entrega nada", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "reservado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await app.inject({ method: "POST", url: `/api/equipos/${id}/entrega` });
    expect(respuesta.statusCode).toBe(401);
    expect(respuesta.json()).toEqual({ error: "Inicia sesión con Google." });
    expect(await almacen.obtener<PrestamoActivo>("prestamos_prestamosActivos", id)).toMatchObject({ estado: "reservado" });
  });
});
