import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { crearServidor } from "../../app/server.js";
import type { Persona } from "../../lib/auth.js";
import { almacenEnMemoria, type Almacen } from "../../lib/datos.js";
import { rutas as rutasEquipos } from "../equipos/index.js";
import type { PrestamoActivo } from "./prestamos.js";
import { rutas } from "./rutas.js";

// Criterios de HU-MOS-01 sobre las rutas reales del contexto: IT presta en el mostrador.
const IT: Persona = { email: "it@empresa.com", nombre: "IT" };
const EMPLEADO: Persona = { email: "luis.garcia@empresa.com", nombre: "Luis" };
const OTRA_EMPLEADA: Persona = { email: "ana.perez@empresa.com", nombre: "Ana" };
const PERSONAS: Record<string, Persona> = { "token-it": IT, "token-luis": EMPLEADO, "token-ana": OTRA_EMPLEADA };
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

function prestar(id: string, payload: unknown) {
  return app.inject({ method: "POST", url: `/api/equipos/${id}/prestamo`, headers: con("token-it"), payload: payload as object });
}

describe("POST /api/equipos/{id}/prestamo", () => {
  it("presta el equipo disponible a la persona indicada, con la fecha de devolución (criterio 1)", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(201);
    expect(respuesta.json()).toEqual({
      id,
      nombre: "Portátil 07",
      estado: "prestado",
      persona: "ana.perez@empresa.com",
      devolucion: "2099-11-20",
    });
    expect(await prestamoDe(id)).toMatchObject({ estado: "prestado", persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
  });

  it("acepta una fecha de devolución anterior a hoy, y el préstamo aparece entre los vencidos (criterio 2)", async () => {
    const id = await darDeAlta("Monitor 03");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2020-12-01" });
    expect(respuesta.statusCode).toBe(201);
    const vencidos = await app.inject({ method: "GET", url: "/api/prestamos/vencidos", headers: con("token-it") });
    expect(vencidos.json()).toEqual([
      { id, nombre: "Monitor 03", persona: "ana.perez@empresa.com", devolucion: "2020-12-01" },
    ]);
  });

  it("responde 400 si falta la persona o la fecha, y no presta el equipo (criterios 3 y 6)", async () => {
    const id = await darDeAlta("Portátil 07");
    const sinFecha = await prestar(id, { persona: "ana.perez@empresa.com" });
    expect(sinFecha.statusCode).toBe(400);
    expect(sinFecha.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    const sinPersona = await prestar(id, { devolucion: "2099-11-20" });
    expect(sinPersona.statusCode).toBe(400);
    expect(sinPersona.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    const personaVacia = await prestar(id, { persona: "  ", devolucion: "2099-11-20" });
    expect(personaVacia.json()).toEqual({ error: "Faltan la persona o la fecha de devolución" });
    expect(await prestamoDe(id)).toBeUndefined();
  });

  it("responde 400 si la fecha de devolución no existe (criterio 5)", async () => {
    const id = await darDeAlta("Portátil 07");
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2026-02-30" });
    expect(respuesta.statusCode).toBe(400);
    expect(respuesta.json()).toEqual({ error: "La fecha de devolución no es válida" });
    expect(await prestamoDe(id)).toBeUndefined();
  });

  it("responde 409 si el equipo está reservado, y sigue reservado a su nombre (criterio 4)", async () => {
    const id = await darDeAlta("Portátil 07");
    await almacen.guardar("prestamos_prestamosActivos", id, {
      estado: "reservado",
      persona: "luis.garcia@empresa.com",
      devolucion: "2099-11-20",
    });
    const respuesta = await prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(409);
    expect(respuesta.json()).toEqual({ error: "El equipo no está disponible" });
    expect(await prestamoDe(id)).toMatchObject({ estado: "reservado", persona: "luis.garcia@empresa.com" });
  });

  it("responde 404 si no existe el equipo (criterio 7)", async () => {
    const respuesta = await prestar("no-existe", { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" });
    expect(respuesta.statusCode).toBe(404);
    expect(respuesta.json()).toEqual({ error: "No existe el equipo" });
  });

  it("con una solicitud y un préstamo a la vez, uno gana y el otro recibe 409 (HU-SOL-02, criterio 2)", async () => {
    const id = await darDeAlta("Portátil 07");
    const solicitud = app.inject({
      method: "POST",
      url: `/api/equipos/${id}/solicitud`,
      headers: con("token-luis"),
      payload: { devolucion: "2099-11-20" },
    });
    const [solicitudRespuesta, prestamoRespuesta] = await Promise.all([
      solicitud,
      prestar(id, { persona: "ana.perez@empresa.com", devolucion: "2099-11-20" }),
    ]);
    expect([solicitudRespuesta.statusCode, prestamoRespuesta.statusCode].sort()).toEqual([201, 409]);
    const perdedora = solicitudRespuesta.statusCode === 409 ? solicitudRespuesta : prestamoRespuesta;
    expect(perdedora.json()).toEqual({ error: "El equipo no está disponible" });
    const equipos = await app.inject({ method: "GET", url: "/api/equipos", headers: con("token-it") });
    const ganadora = solicitudRespuesta.statusCode === 201 ? solicitudRespuesta : prestamoRespuesta;
    expect(equipos.json()).toEqual([expect.objectContaining({ id, persona: ganadora.json<{ persona: string }>().persona })]);
  });
});
